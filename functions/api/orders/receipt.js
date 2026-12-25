/**
 * GET /api/orders/receipt?session=cs_...
 *
 * Sends the signed-in buyer to Stripe's own receipt for one of their orders.
 * The address is asked for each time and never stored: Stripe's receipt links
 * expire, and the page keeps itself current when a refund is made.
 */

import { requireUser } from '../_lib/auth.js';
import { ensureUser } from '../_lib/db.js';

function unavailable(status) {
  return new Response(
    'This receipt is not available right now. Please write to hello@adrianrasmussen.com and we will send it to you.',
    { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } },
  );
}

function stripeReceiptUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname.endsWith('.stripe.com') ? url.href : null;
  } catch {
    return null;
  }
}

export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });

  const auth = await requireUser(request, env);
  if (auth instanceof Response) return auth;
  if (auth.user?.emailVerified !== true) return unavailable(403);
  if (!env.DB || !env.STRIPE_SECRET_KEY) return unavailable(503);

  const sessionId = new URL(request.url).searchParams.get('session') || '';
  if (!/^cs_\w+$/.test(sessionId)) return unavailable(400);

  const user = await ensureUser(env.DB, { userId: auth.userId, email: auth.email });
  const order = user && await env.DB
    .prepare('SELECT stripe_payment_intent_id FROM orders WHERE stripe_session_id = ?1 AND user_id = ?2')
    .bind(sessionId, user.id)
    .first();
  if (!order?.stripe_payment_intent_id) return unavailable(404);

  try {
    const response = await fetch(
      `https://api.stripe.com/v1/payment_intents/${encodeURIComponent(order.stripe_payment_intent_id)}?expand[]=latest_charge`,
      { headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}` } },
    );
    const receipt = response.ok && stripeReceiptUrl((await response.json())?.latest_charge?.receipt_url);
    if (!receipt) return unavailable(502);
    return new Response(null, {
      status: 302, headers: { Location: receipt, 'Cache-Control': 'no-store' },
    });
  } catch {
    return unavailable(502);
  }
}
