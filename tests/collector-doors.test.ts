// Two doors a collector walks through with nothing but a link or a receipt:
// the private viewing page, and "save this order to my account".
//
// Run note: uses node:test's mock.module, so invoke with
// `npx tsx --test --experimental-test-module-mocks tests/collector-doors.test.ts`.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { after, afterEach, beforeEach, describe, it, mock } from 'node:test';

let visitor: unknown;
mock.module('../functions/api/_lib/auth.js', {
  namedExports: {
    requireUser: async () => visitor,
    requireAdmin: async () => new Response(null, { status: 401 }),
    jsonResponse: (body: unknown, init: ResponseInit = {}) => new Response(JSON.stringify(body), init),
  },
});
const { onRequestGet: openViewing } = await import('../functions/api/viewings/[token].js');
const { onRequest: claimOrder } = await import('../functions/api/orders/claim.js');

const migration = (name: string) => readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8');

function d1(database: DatabaseSync) {
  return {
    prepare(sql: string) {
      let values: SQLInputValue[] = [];
      const statement = {
        bind(...next: SQLInputValue[]) { values = next; return statement; },
        async first() { return database.prepare(sql).get(...values) ?? null; },
        async run() {
          return { success: true, meta: { changes: Number(database.prepare(sql).run(...values).changes) } };
        },
      };
      return statement;
    },
  };
}

after(() => mock.reset());

describe('the private viewing page', () => {
  const token = 'viewing_token_private_1234';
  function shared(status: string, data = '{"pieces":[{"id":"UL-1","name":"Earth"}]}') {
    const database = new DatabaseSync(':memory:');
    database.exec(`${migration('002_invoices.sql')}\n${migration('003_viewings.sql')}`);
    database.prepare(`INSERT INTO viewings
        (public_token, status, recipient_name, client_email, intention, chart_json, data_json, invoice_token)
      VALUES (?, ?, 'Ada', 'ada@example.test', 'studio-only intention', '{"sun":"studio-only chart"}', ?, 'invoice_token_studio_only')`)
      .run(token, status, data);
    return {
      open: (asked: string = token) => openViewing({ env: { DB: d1(database) }, params: { token: asked } }),
      status: () => (database.prepare('SELECT status FROM viewings').get() as { status: string }).status,
    };
  }

  it('shows the collector their pieces and nothing the studio keeps to itself', async () => {
    const response = await shared('sent').open();
    const text = await response.text();
    assert.equal(response.status, 200);
    assert.deepEqual(JSON.parse(text), {
      ok: true,
      viewing: { token, recipientName: 'Ada', pieces: [{ id: 'UL-1', name: 'Earth' }] },
    });
    assert.doesNotMatch(text, /ada@example|studio.only/);
  });

  it('opens for the exact link only', async () => {
    const viewing = shared('sent');
    for (const wrong of ['viewing_token_private_9999', '%', '', "x' OR '1'='1", token.toUpperCase()]) {
      assert.equal((await viewing.open(wrong)).status, 404, wrong);
    }
    assert.equal(viewing.status(), 'sent');
  });

  it('notes the first look, and never forgets that pieces were requested', async () => {
    const fresh = shared('sent');
    await fresh.open();
    assert.equal(fresh.status(), 'viewed');

    const requested = shared('requested');
    assert.equal((await requested.open()).status, 200);
    assert.equal(requested.status(), 'requested');
  });

  it('still greets the collector when the saved pieces cannot be read', async () => {
    const response = await shared('sent', '{broken').open();
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, viewing: { token, recipientName: 'Ada' } });
  });
});

describe('saving a guest order to an account', () => {
  const realFetch = globalThis.fetch;
  let database: DatabaseSync;
  let receipt: Response;
  const owner = () => (database.prepare("SELECT user_id FROM orders WHERE stripe_session_id = 'cs_order'").get() as { user_id: number | null }).user_id;
  const claim = (stripeSessionId: unknown = 'cs_order') => claimOrder({
    request: new Request('https://example.test/api/orders/claim', {
      method: 'POST', body: JSON.stringify({ stripeSessionId }),
    }),
    env: { DB: d1(database), STRIPE_SECRET_KEY: 'made-up' },
  });

  beforeEach(() => {
    database = new DatabaseSync(':memory:');
    database.exec(`${migration('001_init.sql')}
      ALTER TABLE users ADD COLUMN auth_user_id TEXT;
      CREATE UNIQUE INDEX one_account ON users(auth_user_id);
      INSERT INTO orders (stripe_session_id, email, status, amount_total, currency)
      VALUES ('cs_order', 'ada@example.test', 'paid', 100, 'usd');`);
    visitor = { userId: 'ada', email: 'Ada@example.test', user: { emailVerified: true } };
    receipt = Response.json({ customer_details: { email: 'ada@example.test' } });
    globalThis.fetch = (async () => receipt) as typeof fetch;
  });
  afterEach(() => { globalThis.fetch = realFetch; });

  it('gives the order to the person whose email paid for it', async () => {
    assert.equal((await claim()).status, 200);
    const ada = database.prepare("SELECT id FROM users WHERE auth_user_id = 'ada'").get() as { id: number };
    assert.equal(owner(), ada.id);
  });

  it('answers only someone signed in, and only a claim that is sent', async () => {
    const visit = await claimOrder({ request: new Request('https://example.test/api/orders/claim'), env: {} });
    assert.equal(visit.status, 405);
    visitor = new Response(null, { status: 401 });
    assert.equal((await claim()).status, 401);
    assert.equal(owner(), null);
  });

  it('refuses someone who only knows the order number', async () => {
    visitor = { userId: 'eve', email: 'eve@example.test', user: { emailVerified: true } };
    assert.equal((await claim()).status, 403);
    assert.equal(owner(), null);
  });

  it('refuses when the receipt has no email, does not exist, or was never named', async () => {
    receipt = Response.json({});
    assert.equal((await claim()).status, 400);
    receipt = new Response('{}', { status: 404 });
    assert.equal((await claim()).status, 404);
    assert.equal((await claim('../customers')).status, 400);
    assert.equal((await claim(null)).status, 400);
    assert.equal(owner(), null);
  });

  it('never moves an order that already belongs to another account', async () => {
    database.exec(`INSERT INTO users (id, auth_user_id, clerk_user_id, email) VALUES (77, 'first', 'first', 'first@example.test');
      UPDATE orders SET user_id = 77;`);
    const response = await claim();
    assert.equal((await response.json() as { changes: number }).changes, 0);
    assert.equal(owner(), 77);
  });
});
