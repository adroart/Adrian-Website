/**
 * What an order says after a declined card, a refund or a dispute.
 *
 * Every event here is synthetic and signed with a throwaway phrase; Stripe is
 * never called. The events run through the real webhook against a real SQLite
 * database, in the orders Stripe actually delivers them, late retries included.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { afterEach, describe, it } from 'node:test';

import { onRequest } from '../functions/api/stripe/webhook.js';

const SIGNING_PHRASE = 'made-up-for-this-test';
const migration = (name: string) =>
  readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8');

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

function shop({ stripeKey }: { stripeKey?: string } = {}) {
  const db = new DatabaseSync(':memory:');
  for (const name of ['001_init.sql', '003_atlas_legacy.sql', '005_atlas_legacy.sql', '006_better_auth.sql']) {
    db.exec(migration(name));
  }
  db.exec('ALTER TABLE users ADD COLUMN auth_user_id TEXT;');
  const prepare = (sql: string) => {
    let values: SQLInputValue[] = [];
    const statement = {
      bind(...args: SQLInputValue[]) { values = args; return statement; },
      async first() { return db.prepare(sql).get(...values) ?? null; },
      async run() {
        const info = db.prepare(sql).run(...values);
        return { success: true, meta: { changes: Number(info.changes) } };
      },
    };
    return statement;
  };
  const env = { DB: { prepare }, STRIPE_WEBHOOK_SECRET: SIGNING_PHRASE, STRIPE_SECRET_KEY: stripeKey };
  return {
    db,
    async send(type: string, object: Record<string, unknown>, header?: (signature: string) => string) {
      const response = await onRequest({ request: await signed({ type, data: { object } }, header), env });
      return response.status;
    },
    status: () => db.prepare('SELECT status FROM orders').get()?.status,
    count: () => Number(db.prepare('SELECT COUNT(*) AS n FROM orders').get()?.n),
    disputedOrder: () => db.exec(`INSERT INTO orders
      (stripe_session_id, stripe_payment_intent_id, email, status, amount_total, currency)
      VALUES ('cs_1', 'pi_1', 'buyer@example.com', 'disputed', 10000, 'USD')`),
  };
}

async function signed(event: unknown, header = (signature: string) => `v1=${signature}`) {
  const body = JSON.stringify(event);
  const timestamp = Math.floor(Date.now() / 1000);
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(SIGNING_PHRASE),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign(
    'HMAC', key, new TextEncoder().encode(`${timestamp}.${body}`),
  ));
  const signature = [...mac].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return new Request('https://example.test/api/stripe/webhook', {
    method: 'POST', body, headers: { 'stripe-signature': `t=${timestamp},${header(signature)}` },
  });
}

const session = (paymentStatus = 'paid', extra: Record<string, unknown> = {}) => ({
  id: 'cs_1', payment_intent: 'pi_1', payment_status: paymentStatus, amount_total: 10000,
  currency: 'usd', customer_details: { email: 'buyer@example.com' }, ...extra,
});
const charge = (refundedAmount: number) => ({
  id: 'ch_1', payment_intent: 'pi_1', amount: 10000,
  amount_refunded: refundedAmount, refunded: refundedAmount === 10000,
});

describe('a declined card', () => {
  it('is accepted before any order exists, so Stripe does not keep resending it', async () => {
    const s = shop();
    assert.equal(await s.send('payment_intent.payment_failed', { id: 'pi_1' }), 200);
    assert.equal(s.count(), 0);
  });

  it('never marks the order failed once a second try has paid', async () => {
    const s = shop();
    await s.send('checkout.session.completed', session());
    assert.equal(await s.send('payment_intent.payment_failed', { id: 'pi_1' }), 200);
    assert.equal(s.status(), 'paid');
  });

  it('does not block a slower bank payment that is still on its way', async () => {
    const s = shop();
    await s.send('checkout.session.completed', session('unpaid'));
    await s.send('payment_intent.payment_failed', { id: 'pi_1' });
    assert.equal(s.status(), 'unpaid');
    await s.send('checkout.session.async_payment_succeeded', session());
    assert.equal(s.status(), 'paid');
  });
});

describe('a payment that does not finish', () => {
  it('marks the order failed when a bank payment is refused', async () => {
    const s = shop();
    await s.send('checkout.session.completed', session('unpaid'));
    assert.equal(await s.send('checkout.session.async_payment_failed', session('unpaid')), 200);
    assert.equal(s.status(), 'failed');
    await s.send('checkout.session.completed', session('unpaid'));
    assert.equal(s.status(), 'failed');
  });

  it('asks Stripe to resend a refused bank payment that arrives before its order', async () => {
    const s = shop();
    assert.equal(await s.send('checkout.session.async_payment_failed', session('unpaid')), 503);
  });

  it('accepts a canceled payment with no order, and cancels one still unpaid', async () => {
    const s = shop();
    assert.equal(await s.send('payment_intent.canceled', { id: 'pi_1' }), 200);
    await s.send('checkout.session.completed', session('unpaid'));
    assert.equal(await s.send('payment_intent.canceled', { id: 'pi_1' }), 200);
    assert.equal(s.status(), 'canceled');
  });

  it('never cancels or fails an order that has been paid', async () => {
    const s = shop();
    await s.send('checkout.session.completed', session());
    assert.equal(await s.send('payment_intent.canceled', { id: 'pi_1' }), 200);
    assert.equal(await s.send('checkout.session.async_payment_failed', session('unpaid')), 200);
    assert.equal(s.status(), 'paid');
  });

  it('keeps a paid order paid when the earlier unpaid notice is resent late', async () => {
    const s = shop();
    await s.send('checkout.session.completed', session('unpaid'));
    await s.send('checkout.session.async_payment_succeeded', session());
    await s.send('checkout.session.completed', session('unpaid'));
    assert.equal(s.status(), 'paid');
  });
});

describe('a refund', () => {
  it('of part of the price marks the order partly refunded, then refunded once all is returned', async () => {
    const s = shop();
    await s.send('checkout.session.completed', session());
    assert.equal(await s.send('charge.refunded', charge(2500)), 200);
    assert.equal(s.status(), 'partially_refunded');
    await s.send('checkout.session.completed', session());
    assert.equal(s.status(), 'partially_refunded');
    await s.send('charge.refunded', charge(10000));
    assert.equal(s.status(), 'refunded');
  });

  it('in full is not undone by a late notice of an earlier part refund', async () => {
    const s = shop();
    await s.send('checkout.session.completed', session());
    await s.send('charge.refunded', charge(10000));
    assert.equal(await s.send('charge.refunded', charge(2500)), 200);
    assert.equal(s.status(), 'refunded');
  });

  it('that arrives before its order is asked for again', async () => {
    const s = shop();
    assert.equal(await s.send('charge.refunded', charge(10000)), 503);
  });
});

describe('a dispute', () => {
  it('is matched by the payment named on the dispute, without calling Stripe', async () => {
    const s = shop();
    await s.send('checkout.session.completed', session());
    globalThis.fetch = (async () => { throw new Error('Stripe must not be called'); }) as typeof fetch;
    assert.equal(await s.send('charge.dispute.created', { charge: 'ch_1', payment_intent: 'pi_1' }), 200);
    assert.equal(s.status(), 'disputed');
    await s.send('charge.refunded', charge(2500));
    assert.equal(s.status(), 'disputed');
  });

  for (const [refunded, expected] of [[0, 'paid'], [2500, 'partially_refunded']] as const) {
    it(`stays when lost, and returns the order to ${expected} when won`, async () => {
      const s = shop({ stripeKey: 'not-a-key' });
      globalThis.fetch = (async () => Response.json(charge(refunded))) as typeof fetch;
      s.disputedOrder();
      const dispute = { charge: 'ch_1', payment_intent: 'pi_1' };
      assert.equal(await s.send('charge.dispute.closed', { ...dispute, status: 'lost' }), 200);
      assert.equal(s.status(), 'disputed');
      assert.equal(await s.send('charge.dispute.closed', { ...dispute, status: 'won' }), 200);
      assert.equal(s.status(), expected);
    });
  }

  it('won is asked for again when Stripe cannot say what was refunded', async () => {
    const s = shop({ stripeKey: 'not-a-key' });
    globalThis.fetch = (async () => new Response('down', { status: 502 })) as typeof fetch;
    s.disputedOrder();
    assert.equal(await s.send('charge.dispute.closed',
      { charge: 'ch_1', payment_intent: 'pi_1', status: 'won' }), 503);
    assert.equal(s.status(), 'disputed');
  });
});

it('counts an order brought to zero by a promotion code as paid, and queues the sale', async () => {
  const s = shop();
  assert.equal(await s.send('checkout.session.completed',
    session('no_payment_required', { payment_intent: null, amount_total: 0 })), 200);
  assert.equal(s.status(), 'paid');
  assert.equal(s.db.prepare('SELECT status FROM atlas_sale_events').get()?.status, 'pending');
});

describe('the signature check', () => {
  const wrong = '0'.repeat(64);
  it('accepts either signature while the signing secret is being changed', async () => {
    const s = shop();
    assert.equal(await s.send('checkout.session.completed', session(), (good) => `v1=${good},v1=${wrong}`), 200);
    assert.equal(await s.send('checkout.session.completed', session(), (good) => `v1=${wrong},v1=${good}`), 200);
  });
  it('still refuses an event with no valid signature', async () => {
    const s = shop();
    assert.equal(await s.send('checkout.session.completed', session(), () => `v1=${wrong},v1=${wrong}`), 400);
    assert.equal(s.count(), 0);
  });
});
