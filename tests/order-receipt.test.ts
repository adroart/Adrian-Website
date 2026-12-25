/** The receipt link, the words for an order's state, and the studio's sale queue. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { after, before, beforeEach, describe, it, mock } from 'node:test';

import { hasReceipt, orderStatusLabel } from '../utils/orderStatus.ts';

let auth: any;
let asked: string[];
let receiptUrl: string | null;
const originalFetch = globalThis.fetch;

before(() => {
  mock.module('../functions/api/_lib/auth.js', { namedExports: {
    requireUser: async () => auth ?? new Response('unauthorized', { status: 401 }),
  } });
  mock.module('../functions/api/_lib/db.js', { namedExports: {
    ensureUser: async () => ({ id: auth.userId === 'owner' ? 1 : 2 }),
  } });
  mock.module('../functions/api/_lib/admin.js', { namedExports: {
    jsonResponse: Response.json, requireAdmin: async () => null, requireDb: () => null,
  } });
  mock.module('../functions/api/_lib/keeper.js', { namedExports: { isMissingTableError: () => false } });
});
after(() => { globalThis.fetch = originalFetch; mock.reset(); });
beforeEach(() => {
  auth = { userId: 'owner', email: 'owner@example.com', user: { emailVerified: true } };
  asked = [];
  receiptUrl = 'https://pay.stripe.com/receipts/synthetic';
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    asked.push(String(input));
    return Response.json({ latest_charge: { receipt_url: receiptUrl } });
  }) as typeof fetch;
});

function database() {
  const db = new DatabaseSync(':memory:');
  for (const name of ['001_init.sql', '003_atlas_legacy.sql', '005_atlas_legacy.sql']) {
    db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8'));
  }
  db.exec(`INSERT INTO users (id, clerk_user_id, email) VALUES (1, 'owner', 'owner@example.com'), (2, 'other', 'other@example.com');
    INSERT INTO orders (user_id, stripe_session_id, stripe_payment_intent_id, email, status, amount_total, currency)
    VALUES (1, 'cs_1', 'pi_1', 'owner@example.com', 'refunded', 10000, 'USD');`);
  const DB = { prepare(sql: string) {
    let values: SQLInputValue[] = [];
    const statement = {
      bind(...args: SQLInputValue[]) { values = args; return statement; },
      async first() { return db.prepare(sql).get(...values) ?? null; },
      async all() { return { results: db.prepare(sql).all(...values) }; },
    };
    return statement;
  } };
  return { db, DB };
}

async function receipt(session: string) {
  const { onRequest } = await import('../functions/api/orders/receipt.js');
  return onRequest({
    request: new Request(`https://adrianrasmussen.com/api/orders/receipt?session=${session}`),
    env: { DB: database().DB, STRIPE_SECRET_KEY: 'not-a-key' },
  });
}

describe('the receipt link', () => {
  it('takes the buyer to the Stripe receipt for their own order', async () => {
    const response = await receipt('cs_1');
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('Location'), receiptUrl);
    assert.equal(asked.length, 1);
    assert.match(asked[0], /\/payment_intents\/pi_1\?/);
  });

  it('gives nothing to anyone else, and does not ask Stripe', async () => {
    auth.userId = 'other';
    assert.equal((await receipt('cs_1')).status, 404);
    auth.user.emailVerified = false;
    assert.equal((await receipt('cs_1')).status, 403);
    auth = null;
    assert.equal((await receipt('cs_1')).status, 401);
    assert.deepEqual(asked, []);
  });

  it('never sends the buyer to an address that is not Stripe', async () => {
    receiptUrl = 'https://stripe.com.example.test/receipt';
    assert.equal((await receipt('cs_1')).status, 502);
    receiptUrl = null;
    assert.equal((await receipt('cs_1')).status, 502);
  });

  it('is what the orders page links to, never the private Stripe dashboard', () => {
    const page = readFileSync(new URL('../components/account/OrdersList.tsx', import.meta.url), 'utf8');
    assert.match(page, /\/api\/orders\/receipt\?session=/);
    assert.doesNotMatch(page, /dashboard\.stripe\.com/);
  });
});

it('says an order state in plain words, and offers a receipt only for money taken', () => {
  assert.equal(orderStatusLabel('partially_refunded'), 'Partly refunded');
  assert.equal(orderStatusLabel('unpaid'), 'Payment on its way');
  assert.equal(orderStatusLabel('something_new'), 'something new');
  assert.equal(hasReceipt({ status: 'refunded', amountTotal: 10000 }), true);
  assert.equal(hasReceipt({ status: 'unpaid', amountTotal: 10000 }), false);
  assert.equal(hasReceipt({ status: 'paid', amountTotal: 0 }), false);
});

it('tells the studio when a sale waiting to be confirmed has been refunded', async () => {
  const { db, DB } = database();
  db.exec(`INSERT INTO atlas_sale_events (sale_id, buyer_email, sale_date) VALUES
    ('cs_1', 'owner@example.com', '2026-12-01'), ('sale-by-hand', 'other@example.com', '2026-12-01')`);
  const { listAtlasSales } = await import('../functions/api/admin/atlas-sales.js');
  const { pending } = await listAtlasSales(DB, 'https://example.test/api/admin/atlas-sales') as any;
  const states = Object.fromEntries(pending.map((sale: any) => [sale.saleId, sale.paymentStatus]));
  assert.deepEqual(states, { cs_1: 'refunded', 'sale-by-hand': null });
});
