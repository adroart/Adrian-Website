import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { after, before, describe, it, mock } from 'node:test';

let signedIn = true;
before(() => mock.module('../lib/account/auth.server.js', { namedExports: {
  createAuth: () => ({ api: { getSession: async () => signedIn ? ({
    session: { id: 'session' },
    user: { id: 'admin-user', email: 'admin@example.com', emailVerified: true },
  }) : null } }),
} }));
after(() => mock.reset());

const TOKEN = 'buyer-token-0123456789';
const file = (name: string) => readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8');
const schema = readdirSync(new URL('../migrations/', import.meta.url))
  .filter((name) => name.endsWith('.sql') && Number(name.slice(0, 3)) <= 51).sort().map(file).join('\n');

function fixture({ delivery = true, offer = 1 } = {}) {
  const database = new DatabaseSync(':memory:');
  database.exec('PRAGMA foreign_keys = ON');
  database.exec(schema);
  if (delivery) database.exec(file('076_invoice_deliveries.sql'));
  database.prepare(`INSERT INTO invoices
    (invoice_number, public_token, status, client_name, job_title, job_description, currency,
     total_cents, due_today_cents, payment_schedule_json, offer_payment_choice, sent_at)
    VALUES ('INV-1', ?, 'sent', 'Noa Sample', 'Sol Star', 'Original', 'USD', 120001, 120001,
      '[{"label":"Full payment","description":"","dueTiming":"Due today","amountCents":120001}]', ?, 1)`)
    .run(TOKEN, offer);
  const DB = { prepare(sql: string) {
    let values: SQLInputValue[] = [];
    return {
      bind(...next: SQLInputValue[]) { values = next; return this; },
      async first() { return database.prepare(sql).get(...values) ?? null; },
      async all() { return { results: database.prepare(sql).all(...values) }; },
    };
  } };
  return { database, env: { DB, ADMIN_EMAILS: 'admin@example.com' } as any };
}

async function call(handler: any, env: any, params: object, body?: unknown) {
  const response = await handler({ env, params, request: new Request('https://adrianrasmussen.com/x', {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://adrianrasmussen.com' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }) });
  return { status: response.status, body: await response.json() as any };
}
const plan = async (env: any, value: unknown, token = TOKEN) => call(
  (await import('../functions/api/invoices/[token]/plan.js')).onRequestPost, env, { token }, { plan: value });
const arrival = async (env: any, body: unknown) => call(
  (await import('../functions/api/invoices/[token]/arrival.js')).onRequestPost, env, { token: TOKEN }, body);
const studio = async (env: any, body?: unknown) => call(
  (await import('../functions/api/admin/invoices/[id]/delivery.js')).onRequest, env, { id: '1' }, body);
const buyer = async (env: any) => (await call(
  (await import('../functions/api/invoices/[token].js')).onRequestGet, env, { token: TOKEN })).body.invoice;
const pay = (database: DatabaseSync, cents: number) => database.prepare(`INSERT INTO invoice_payment_events
  (id, invoice_id, idempotency_key, request_digest, paid_cents, administrator_user_id, administrator_email, created_at)
  VALUES (?, 1, ?, ?, ?, 'admin', 'admin@example.com', 10)`)
  .run(`p-${cents}`, `payment-${cents}`, 'a'.repeat(64), cents);
const travel = { carrier: 'DHL', trackingNumber: '123', trackingUrl: 'https://example.com/123', insurance: 'insured', onItsWay: true };

describe('the buyer keeps their choice of payments', () => {
  it('saves two payments that add up to the total, and can change back before paying', async () => {
    const { database, env } = fixture();
    const two = await plan(env, 'two_part');
    assert.equal(two.status, 200);
    const saved = await buyer(env);
    assert.deepEqual(saved.paymentSchedule.map((step: any) => step.amountCents), [60000, 60001]);
    assert.equal(saved.dueTodayCents, 60000);
    assert.equal(saved.totalCents, 120001);
    assert.equal((await plan(env, 'single')).status, 200);
    assert.equal((await buyer(env)).paymentSchedule.length, 1);
    database.close();
  });

  it('is locked once something is paid, and refused where it was never offered', async () => {
    const paid = fixture();
    await plan(paid.env, 'two_part');
    pay(paid.database, 60000);
    assert.equal((await plan(paid.env, 'single')).body.error, 'plan_locked');
    assert.equal((await buyer(paid.env)).paymentSchedule.length, 2);
    const fixed = fixture({ offer: 0 });
    assert.equal((await plan(fixed.env, 'two_part')).status, 409);
    assert.equal((await plan(fixed.env, 'three_part')).status, 400);
    assert.equal((await plan(fixed.env, 'two_part', 'someone-elses-token')).status, 404);
    paid.database.close(); fixed.database.close();
  });
});

describe('a paid piece travels to its buyer', () => {
  it('leaves only when paid in full, then arrives, with nothing said about damage lost', async () => {
    const { database, env } = fixture();
    assert.equal((await studio(env, travel)).body.error, 'invoice_not_paid');
    assert.equal((await studio(env, { ...travel, onItsWay: false })).status, 200);
    assert.equal((await arrival(env, { damaged: false })).status, 404);
    pay(database, 120001);
    assert.equal((await arrival(env, { damaged: false })).body.error, 'not_on_its_way');
    assert.equal((await studio(env, travel)).status, 200);
    const onItsWay = (await buyer(env)).delivery;
    assert.ok(onItsWay.sentAt);
    assert.equal(onItsWay.arrivedAt, null);
    assert.equal((await arrival(env, { damaged: false })).status, 200);
    assert.equal((await arrival(env, { damaged: true, note: ' ' })).body.error, 'damage_note_required');
    await arrival(env, { damaged: true, note: 'A corner is cracked' });
    await arrival(env, { damaged: true, note: 'The box was open' });
    const { delivery } = (await studio(env)).body;
    assert.ok(delivery.arrivedAt && delivery.damagedAt);
    assert.equal(delivery.damageNote, 'A corner is cracked\n\nThe box was open');
    // Correcting the tracking number later keeps the day it left and what the buyer said.
    const corrected = (await studio(env, { ...travel, trackingNumber: '456' })).body.delivery;
    assert.equal(corrected.sentAt, delivery.sentAt);
    assert.equal(corrected.damageNote, delivery.damageNote);
    database.close();
  });

  it('refuses a tracking link that is not a plain https address', async () => {
    const { database, env } = fixture();
    for (const trackingUrl of ['javascript:alert(1)', 'http://example.com', 'https://a:b@example.com', 'nonsense']) {
      assert.equal((await studio(env, { ...travel, trackingUrl })).body.error, 'invalid_tracking_link');
    }
    database.close();
  });

  it('is closed to anyone not signed in to the studio', async () => {
    const { database, env } = fixture();
    signedIn = false;
    try { assert.ok([401, 403].includes((await studio(env, travel)).status)); } finally { signedIn = true; }
    database.close();
  });

  it('leaves invoices readable before migration 076', async () => {
    const { database, env } = fixture({ delivery: false });
    assert.equal((await buyer(env)).delivery, null);
    assert.equal((await studio(env, travel)).body.error, 'delivery_not_open');
    database.close();
  });
});
