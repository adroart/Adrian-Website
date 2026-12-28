/**
 * Two buyers must not both pay for the same piece.
 *
 * The real checkout and the real webhook run against an in-memory database and a
 * made-up Stripe. Nothing leaves this machine.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { after, before, beforeEach, describe, it, mock } from 'node:test';

import { LAUNCH_FLAGS } from '../launchFlags.ts';

const SIGNING_PHRASE = 'made-up-for-this-test';
const originalFetch = globalThis.fetch;
const shopEnabled = LAUNCH_FLAGS.shopEnabled;
let checkout: (context: any) => Promise<Response>;
let webhook: (context: any) => Promise<Response>;
let sessions: Array<URLSearchParams>;
let expired: string[];
let canExpire: boolean;
let stripeWorks: boolean;

before(async () => {
  const works = [
    { id: 'ONE', title: 'The Only One', availability: 'READY_TO_SHIP', stripePriceId: 'price_one' },
    { id: 'SIZES', title: 'Many Sizes', availability: 'MADE_TO_ORDER', sizeVariants: [
      { size: '29 cm', availability: 'IN_STOCK', stripePriceId: 'price_small' },
      { size: '90 cm', availability: 'MADE_TO_ORDER', stripePriceId: 'price_large' },
    ] },
  ];
  mock.module('../data/mockData.ts', { namedExports: { FULL_ARCHIVE: works, workById: (id: string) => works.find((one) => one.id === id) } });
  mock.module('../functions/api/_lib/auth.js', { namedExports: { verifyRequest: async () => null } });
  mock.module('../functions/api/_lib/db.js', { namedExports: { getUserByAuthId: async () => null } });
  LAUNCH_FLAGS.shopEnabled = true;
  ({ onRequestPost: checkout } = await import('../functions/api/checkout.js'));
  ({ onRequest: webhook } = await import('../functions/api/stripe/webhook.js'));
});
after(() => { globalThis.fetch = originalFetch; LAUNCH_FLAGS.shopEnabled = shopEnabled; mock.reset(); });

beforeEach(() => {
  sessions = []; expired = []; canExpire = true; stripeWorks = true;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/expire')) {
      expired.push(url.split('/').at(-2)!);
      return Response.json({}, { status: canExpire ? 200 : 400 });
    }
    if (url.includes('/line_items')) return Response.json({ data: [], has_more: false });
    assert.ok(url.endsWith('/checkout/sessions'), url);
    if (!stripeWorks) return Response.json({ error: {} }, { status: 400 });
    sessions.push(new URLSearchParams(String(init?.body)));
    return Response.json({ id: `cs_${sessions.length}`, url: 'https://checkout.stripe.com/synthetic' });
  }) as typeof fetch;
});

function shop(originals: Array<[id: string, artwork: string, size: string]> = [['po_1', 'ONE', 'one size']]) {
  const db = new DatabaseSync(':memory:');
  for (const name of ['001_init.sql', '003_atlas_legacy.sql', '005_atlas_legacy.sql', '006_better_auth.sql',
    '053_physical_originals.sql', '075_shop_holds.sql']) {
    db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8'));
  }
  db.exec('ALTER TABLE users ADD COLUMN auth_user_id TEXT;');
  for (const row of originals) {
    db.prepare("INSERT INTO physical_originals (id, artwork_id, size, status) VALUES (?, ?, ?, 'available')").run(...row);
  }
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
  const env = {
    DB: { prepare, batch: (all: any[]) => Promise.all(all.map((one) => one.run())) },
    STRIPE_SECRET_KEY: 'not-a-key', STRIPE_WEBHOOK_SECRET: SIGNING_PHRASE,
  };
  return {
    db,
    async buy(price = 'price_one', extra: Record<string, unknown> = {}, quantity = 1) {
      const response = await checkout({ env, request: new Request('https://adrianrasmussen.com/api/checkout', {
        method: 'POST',
        headers: { Origin: 'https://adrianrasmussen.com', 'cf-connecting-ip': String(Math.random()) },
        body: JSON.stringify({ items: [{ stripePriceId: price, quantity }], ...extra }),
      }) });
      return { status: response.status, body: await response.json() as any };
    },
    /** Stripe says what became of the nth payment page. */
    async tell(type: string, n = 1, paymentStatus = 'paid') {
      const body = JSON.stringify({ type, data: { object: {
        id: `cs_${n}`, payment_intent: `pi_${n}`, payment_status: paymentStatus, amount_total: 10000, currency: 'usd',
        customer_details: { email: 'buyer@example.com' }, metadata: { hold: sessions[n - 1].get('metadata[hold]') },
      } } });
      const timestamp = Math.floor(Date.now() / 1000);
      const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(SIGNING_PHRASE),
        { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${body}`)));
      const signature = [...mac].map((byte) => byte.toString(16).padStart(2, '0')).join('');
      return (await webhook({ env, request: new Request('https://example.test/api/stripe/webhook', {
        method: 'POST', body, headers: { 'stripe-signature': `t=${timestamp},v1=${signature}` },
      }) })).status;
    },
    pieceStatus: () => db.prepare('SELECT status FROM physical_originals').get()?.status,
    letHoldsEnd: () => db.exec('UPDATE shop_holds SET expires_at = unixepoch() - 1'),
  };
}

describe('a piece that already exists', () => {
  it('goes to one of two buyers who press buy together', async () => {
    const s = shop();
    const results = await Promise.all([s.buy(), s.buy()]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal(sessions.length, 1);
    assert.match(results.find((r) => r.status === 409)!.body.error, /^The Only One has just sold, or someone else is paying/);
  });

  it('closes the payment page before the hold ends', async () => {
    const s = shop();
    await s.buy();
    const closes = Number(sessions[0].get('expires_at'));
    const holdEnds = Number(s.db.prepare('SELECT expires_at FROM shop_holds').get()?.expires_at);
    assert.ok(closes >= Date.now() / 1000 + 30 * 60 - 1);
    assert.ok(holdEnds >= closes + 29 * 60);
  });

  it('is offered again after an abandoned checkout', async () => {
    const s = shop();
    await s.buy();
    s.letHoldsEnd();
    assert.equal((await s.buy()).status, 200);
  });

  it('stays sold after payment, however long ago the hold ended', async () => {
    const s = shop();
    await s.buy();
    assert.equal(await s.tell('checkout.session.completed'), 200);
    assert.equal(s.pieceStatus(), 'reserved');
    s.letHoldsEnd();
    assert.equal((await s.buy()).status, 409);
  });

  it('is kept while a bank payment is on its way, and returned if it is refused', async () => {
    const s = shop();
    await s.buy();
    await s.tell('checkout.session.completed', 1, 'unpaid');
    assert.equal(s.pieceStatus(), 'reserved');
    assert.equal(await s.tell('checkout.session.async_payment_failed', 1, 'unpaid'), 200);
    assert.equal(s.pieceStatus(), 'available');
    assert.equal((await s.buy()).status, 200);
  });

  it('can be bought by the same buyer who went back and started again', async () => {
    const s = shop();
    const first = await s.buy();
    assert.equal((await s.buy('price_one', { earlierSession: first.body.session })).status, 200);
    assert.deepEqual(expired, ['cs_1']);
  });

  it('stays held when the earlier payment page cannot be closed', async () => {
    const s = shop();
    const first = await s.buy();
    canExpire = false;
    assert.equal((await s.buy('price_one', { earlierSession: first.body.session })).status, 409);
  });

  it('is let go at once when Stripe refuses to open a payment page', async () => {
    const s = shop();
    stripeWorks = false;
    assert.equal((await s.buy()).status, 502);
    stripeWorks = true;
    assert.equal((await s.buy()).status, 200);
  });

  it('is not sold when it was never counted, or the holds table is missing', async () => {
    assert.equal((await shop([]).buy()).status, 409);
    const s = shop();
    s.db.exec('DROP TABLE shop_holds');
    assert.equal((await s.buy()).status, 503);
    assert.equal(sessions.length, 0);
  });

  it('sells as many as were counted, and never part of an order', async () => {
    const s = shop([['po_1', 'SIZES', '29 cm'], ['po_2', 'SIZES', '29 cm']]);
    assert.equal((await s.buy('price_small', {}, 3)).status, 409);
    assert.equal((await s.buy('price_small')).status, 200);
    assert.equal((await s.buy('price_small')).status, 200);
    assert.equal((await s.buy('price_small')).status, 409);
  });
});

it('a made-to-order size never runs out and needs no count', async () => {
  const s = shop([]);
  assert.equal((await s.buy('price_large')).status, 200);
  assert.equal((await s.buy('price_large')).status, 200);
  assert.equal(sessions[0].get('metadata[hold]'), null);
});
