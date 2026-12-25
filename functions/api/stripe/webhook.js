/**
 * POST /api/stripe/webhook
 *
 * Receives Stripe webhook events with HMAC verification (no SDK). Listens
 * for checkout success and payment reversal events, persisting orders + line
 * items into D1 without allowing late success delivery to erase a terminal
 * reversal state. Idempotent on stripe_session_id UNIQUE.
 *
 * Configure in the Stripe dashboard:
 *   - Endpoint: https://<site>/api/stripe/webhook
 *   - Events: checkout.session.completed, checkout.session.async_payment_succeeded,
 *     checkout.session.async_payment_failed, charge.refunded,
 *     payment_intent.canceled, charge.dispute.created, charge.dispute.closed
 *   - payment_intent.payment_failed is accepted but changes nothing: a declined
 *     card leaves the checkout open for another try.
 *   - Set STRIPE_WEBHOOK_SECRET (Functions env)
 */

import { verifyStripeWebhook } from '../_lib/stripe.js';
import { recordPendingAtlasSale } from '../_lib/atlasSale.js';
import { reserveHeldPieces, returnReservedPieces } from '../_lib/shopHolds.js';

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  if (!env.STRIPE_WEBHOOK_SECRET) return new Response('webhook_not_configured', { status: 503 });
  if (!env.DB) return new Response('db_not_configured', { status: 503 });

  const verified = await verifyStripeWebhook(request, env);
  if (!verified) return new Response('invalid_signature', { status: 400 });

  const { event } = verified;
  try {
    if (await applyOrderStatusEvent(env, event)) {
      const refused = event.type === 'checkout.session.async_payment_failed' && event.data.object.metadata?.hold;
      if (refused) await returnReservedPieces(env.DB, refused);
      return new Response('ok', { status: 200 });
    }
  } catch {
    return new Response('order_status_update_failed', { status: 503 });
  }
  if (
    event.type !== 'checkout.session.completed' &&
    event.type !== 'checkout.session.async_payment_succeeded'
  ) {
    return new Response('ok', { status: 200 });
  }

  const s = event.data?.object;
  if (!s?.id || !s.id.startsWith('cs_')) return new Response('ok', { status: 200 });

  const sessionId = s.id;
  const piId = s.payment_intent ?? null;
  const email = (s.customer_details?.email || s.customer_email || '').trim().toLowerCase();
  // A promotion code can bring the total to zero. Nothing is owed, so it is paid.
  const status = s.payment_status === 'no_payment_required' ? 'paid' : (s.payment_status || 'pending');
  const amountTotal = s.amount_total ?? 0;
  // Store currency uppercase to stay consistent with invoices/atlas tables.
  const currency = (s.currency || 'usd').toUpperCase();

  // Bridge emails and legacy customer links do not prove mailbox ownership.
  // Resolve them only through the current verified Better Auth identity.
  // Unmatched purchases stay guest orders, claimable after verification.
  let userId = null;
  if (s.customer) {
    const u = await env.DB
      .prepare(`SELECT bridge.id FROM users AS bridge
        JOIN user AS identity ON identity.id = bridge.auth_user_id
        WHERE bridge.stripe_customer_id = ?1 AND identity.emailVerified = 1
          AND lower(trim(identity.email)) = ?2
          AND lower(trim(identity.email)) = lower(trim(bridge.email))`)
      .bind(s.customer, email)
      .first();
    if (u) userId = u.id;
  }
  if (!userId && email) {
    const u = await env.DB
      .prepare(`SELECT bridge.id FROM users AS bridge
        JOIN user AS identity ON identity.id = bridge.auth_user_id
        WHERE lower(trim(identity.email)) = ?1 AND identity.emailVerified = 1
          AND lower(trim(identity.email)) = lower(trim(bridge.email))`)
      .bind(email)
      .first();
    if (u) userId = u.id;
  }

  // Insert the order; ON CONFLICT idempotently no-ops when this webhook
  // fires twice for the same session.
  const orderInsert = await upsertCheckoutOrder(env, {
    userId, sessionId, piId, email, status, amountTotal, currency,
  });

  // Before anything that can fail and be retried: the piece must leave the shop
  // while it is still held. A bank payment on its way counts, too.
  if (s.metadata?.hold && event.type === 'checkout.session.completed') {
    try {
      await reserveHeldPieces(env.DB, s.metadata.hold);
    } catch {
      return new Response('piece_reserve_failed', { status: 503 });
    }
  }

  // Fetch line items separately because the webhook payload doesn't
  // include them.
  if (env.STRIPE_SECRET_KEY) {
    try {
      const liRes = await fetch(
        `https://api.stripe.com/v1/checkout/sessions/${sessionId}/line_items?limit=100&expand[]=data.price.product`,
        { headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}` } },
      );
      if (!liRes.ok) throw new Error('stripe_line_items_fetch_failed');
      const lineItems = await liRes.json();
      if (!lineItems || !Array.isArray(lineItems.data) || lineItems.has_more === true) {
        throw new Error('stripe_line_items_incomplete');
      }
      await replaceOrderLineItems(env, sessionId, lineItems.data);
    } catch (err) {
      console.warn('[stripe/webhook] line items fetch failed:', err);
      return new Response('line_item_enrichment_failed', { status: 503 });
    }
  }

  // Enqueue the living-legacy atlas sale bridge (M4): a direct D1 write
  // into atlas_sale_events, the same table the mandalacodes admin queue
  // reads via the shared `DB` binding. A failed enqueue returns 503 so Stripe
  // retries the idempotent order and queue writes.
  if (status === 'paid') {
    try {
      const queued = await recordPendingAtlasSale(env, {
        saleId: sessionId,
        buyerEmail: email,
        buyerName: s.customer_details?.name || undefined,
        saleDate: new Date((s.created ?? Math.floor(Date.now() / 1000)) * 1000).toISOString(),
        priceCents: amountTotal,
        currency,
        // sku/pieceId/editionNumber left unset: Adrian picks the piece in the
        // admin queue (the webhook's word never decides which piece moves).
      });
      if (!queued?.ok) return new Response('atlas_sale_enqueue_failed', { status: 503 });
    } catch (err) {
      console.warn('[stripe/webhook] atlas pending sale enqueue failed:', err);
      return new Response('atlas_sale_enqueue_failed', { status: 503 });
    }
  }

  return new Response('ok', { status: 200 });
}

export async function replaceOrderLineItems(env, sessionId, lineItems) {
  if (typeof env?.DB?.batch !== 'function') throw new Error('atomic_write_unavailable');
  const orderRow = await env.DB.prepare(
    'SELECT id FROM orders WHERE stripe_session_id = ?1',
  ).bind(sessionId).first();
  if (!orderRow?.id) throw new Error('order_not_found');
  const statements = [
    env.DB.prepare('DELETE FROM order_items WHERE order_id = ?1').bind(orderRow.id),
  ];
  for (const li of lineItems) {
    if (!li || typeof li !== 'object') throw new Error('invalid_line_item');
    const productId =
      (typeof li.price?.product === 'object' ? li.price.product?.metadata?.product_id : null)
      || (typeof li.price?.product === 'string' ? li.price.product : null)
      || li.price?.id
      || 'unknown';
    statements.push(env.DB.prepare(
      `INSERT INTO order_items (order_id, product_id, description, quantity, amount_subtotal)
       VALUES (?1, ?2, ?3, ?4, ?5)`,
    ).bind(
      orderRow.id, String(productId), li.description || '', li.quantity || 1,
      li.amount_subtotal ?? 0,
    ));
  }
  const results = await env.DB.batch(statements);
  if (!Array.isArray(results) || results.length !== statements.length
    || results.some((result) => result?.success !== true)) {
    throw new Error('line_item_replace_failed');
  }
  return { ok: true, count: lineItems.length };
}

export async function upsertCheckoutOrder(env, {
  userId, sessionId, piId, email, status, amountTotal, currency,
}) {
  return env.DB
    .prepare(
      `INSERT INTO orders (user_id, stripe_session_id, stripe_payment_intent_id, email, status, amount_total, currency)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
       ON CONFLICT(stripe_session_id) DO UPDATE SET
         status = CASE
           WHEN excluded.status = 'paid'
             AND orders.status NOT IN ('refunded', 'partially_refunded', 'disputed') THEN 'paid'
           ELSE orders.status
         END,
         stripe_payment_intent_id = COALESCE(orders.stripe_payment_intent_id, excluded.stripe_payment_intent_id),
         user_id = COALESCE(orders.user_id, excluded.user_id)`,
    )
    .bind(userId, sessionId, piId, email, status, amountTotal, currency)
    .run();
}

const idOf = (value) => (typeof value === 'string' ? value : value?.id) || null;

async function fetchCharge(env, chargeId) {
  if (!chargeId || !env.STRIPE_SECRET_KEY) return null;
  const response = await fetch(`https://api.stripe.com/v1/charges/${encodeURIComponent(chargeId)}`, {
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}` },
  });
  return response.ok ? response.json() : null;
}

/** The payment a dispute is about: named on the dispute, or on its charge. */
async function disputedPayment(env, dispute) {
  return idOf(dispute.payment_intent)
    || idOf(dispute.charge?.payment_intent)
    || idOf((await fetchCharge(env, idOf(dispute.charge)))?.payment_intent);
}

const refundStatus = (charge) => (charge.refunded === true ? 'refunded' : 'partially_refunded');

/**
 * Stripe resends events and does not keep them in order, so each change names
 * the states it may not replace (`keep`). An event that finds its order already
 * in one of those states is finished, not an error.
 */
export async function applyOrderStatusEvent(env, event) {
  const object = event?.data?.object || {};
  const SETTLED = ['paid', 'partially_refunded', 'refunded', 'disputed'];
  let status;
  let column = 'stripe_payment_intent_id';
  let reference;
  let keep = [];
  let orderExpected = true;

  switch (event?.type) {
    case 'payment_intent.payment_failed':
      // One declined try. The buyer can use another card in the same checkout,
      // and a bank payment that is finally refused has its own event below.
      return true;
    case 'checkout.session.async_payment_failed':
      status = 'failed'; column = 'stripe_session_id'; reference = object.id; keep = SETTLED;
      break;
    case 'payment_intent.canceled':
      // An abandoned checkout never became an order, so there may be none.
      status = 'canceled'; reference = object.id; keep = SETTLED; orderExpected = false;
      break;
    case 'charge.refunded':
      status = refundStatus(object); reference = idOf(object.payment_intent);
      if (status === 'partially_refunded') keep = ['refunded', 'disputed'];
      break;
    case 'charge.dispute.created':
      status = 'disputed'; reference = await disputedPayment(env, object);
      break;
    case 'charge.dispute.closed': {
      if (object.status !== 'won' && object.status !== 'warning_closed') return true;
      // The order goes back to what the charge says, earlier part refunds included.
      const charge = await fetchCharge(env, idOf(object.charge));
      if (!charge) throw new Error('disputed charge unavailable');
      status = charge.amount_refunded > 0 ? refundStatus(charge) : 'paid';
      reference = idOf(object.payment_intent) || idOf(charge.payment_intent);
      keep = ['paid', 'partially_refunded', 'refunded'];
      break;
    }
    default:
      return false;
  }

  if (!reference) throw new Error('order status reference unresolved');
  const result = await env.DB.prepare(
    `UPDATE orders SET status = ?1
      WHERE ${column} = ?2 AND status NOT IN (SELECT value FROM json_each(?3))`,
  ).bind(status, reference, JSON.stringify(keep)).run();
  if (!result?.success) throw new Error('order status update failed');
  if ((result.meta?.changes ?? 0) > 0 || !orderExpected) return true;

  const order = await env.DB.prepare(`SELECT id FROM orders WHERE ${column} = ?1`).bind(reference).first();
  // The order may simply not have arrived yet; the 503 makes Stripe send this again.
  if (!order) throw new Error('order status target unresolved');
  return true;
}
