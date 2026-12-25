/**
 * How often one place may ask for sign-in codes or try passwords
 * (functions/api/_lib/signInLimits.js), on the real migration.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, it } from 'node:test';

import { ipHashFor } from '../functions/api/_lib/pieceWall.js';
import { addressOf, refuseTooManySignIns, waitForForm } from '../functions/api/_lib/signInLimits.js';

const schema = readFileSync(new URL('../migrations/003_rate_limit.sql', import.meta.url), 'utf8');
const NOW = Date.UTC(2027, 0, 1);
const MINUTE = 60_000;
const CODES = 'email-otp/send-verification-otp';
const PASSWORD = 'sign-in/email';

function site({ table = true } = {}) {
  const database = new DatabaseSync(':memory:');
  if (table) database.exec(schema);
  const DB = {
    prepare(sql: string) {
      let values: Record<string, SQLInputValue> = {};
      return {
        bind(...next: SQLInputValue[]) { values = Object.fromEntries(next.map((v, i) => [i + 1, v])); return this; },
        async first() { return database.prepare(sql).get(values) ?? null; },
        async run() { return database.prepare(sql).run(values); },
      };
    },
  };
  const ask = async (path: string, email: string | undefined, { ip = '203.0.113.7', at = NOW, method = 'POST' } = {}) => {
    const request = new Request(`https://adrianrasmussen.com/api/auth/${path}`, {
      method,
      headers: { 'cf-connecting-ip': ip },
      ...(method === 'POST' ? { body: email === undefined ? 'not json' : JSON.stringify({ email }) } : {}),
    });
    const refused = await refuseTooManySignIns(request, { DB }, undefined, at);
    if (method === 'POST') assert.ok(await request.text(), 'the request is still there for Better Auth to read');
    return refused;
  };
  return { database, ask, DB };
}

async function until(tries: number, go: (i: number) => Promise<Response | null>) {
  for (let i = 0; i < tries; i += 1) if (await go(i)) return i;
  return tries;
}

describe('sign-in limits', () => {
  it('sends five codes to one inbox, then waits ten minutes', async () => {
    const { ask } = site();
    assert.equal(await until(20, () => ask(CODES, 'keeper@example.com')), 5);
    const refused = await ask(CODES, ' Keeper@Example.com ', { at: NOW + MINUTE });
    assert.equal(refused?.status, 429);
    assert.equal(refused?.headers.get('Retry-After'), String(9 * 60));
    assert.equal(await ask(CODES, 'keeper@example.com', { at: NOW + 10 * MINUTE }), null);
  });

  it('allows ten tries at a password, and leaves asking for a code open', async () => {
    const { ask } = site();
    assert.equal(await until(40, () => ask(PASSWORD, 'keeper@example.com')), 10);
    assert.equal(await ask(CODES, 'keeper@example.com'), null);
  });

  it('one refused address does not shut the keeper out from another', async () => {
    const { ask } = site();
    await until(200, async () => { await ask(CODES, 'keeper@example.com'); return null; });
    assert.equal(await ask(CODES, 'keeper@example.com', { ip: '198.51.100.9' }), null);
  });

  it('counts one inbox across many addresses, and one address across many inboxes', async () => {
    const many = site();
    assert.equal(await until(60, (i) => many.ask(CODES, 'keeper@example.com', { ip: `198.51.100.${i}` })), 20);
    const one = site();
    assert.equal(await until(90, (i) => one.ask(CODES, `someone${i}@example.com`)), 40);
  });

  it('an extra slash does not get past it', async () => {
    const { ask } = site();
    await until(5, async () => { await ask(CODES, 'keeper@example.com'); return null; });
    assert.equal((await ask(`${CODES}/`, 'keeper@example.com'))?.status, 429);
    assert.equal((await ask(`/${CODES}`, 'keeper@example.com'))?.status, 429);
  });

  it('counts what it cannot read, and leaves the rest of signing in alone', async () => {
    const { ask } = site();
    assert.equal(await until(90, () => ask(PASSWORD, undefined)), 60);
    assert.equal(await until(90, () => ask('get-session', 'keeper@example.com')), 90);
    assert.equal(await until(90, () => ask(PASSWORD, undefined, { method: 'GET' })), 90);
  });

  it('still limits, and never fails, without its table', async () => {
    const { ask } = site({ table: false });
    // The count in memory goes by the real clock and is shared by this whole file.
    assert.equal(await until(20, () => ask(CODES, 'no-table@example.com', { ip: '192.0.2.1' })), 5);
  });

  it('keeps no email or address in the open', async () => {
    const { database, ask } = site();
    await ask(CODES, 'keeper@example.com');
    const kept = JSON.stringify(database.prepare('SELECT * FROM rate_limit_hits').all());
    assert.doesNotMatch(kept, /keeper|example|203\.0/);
  });

  it('treats one IPv6 home as one address', () => {
    assert.equal(addressOf('2001:db8:1:2:aaaa::1'), '2001:db8:1:2');
    assert.equal(addressOf('2001:0db8:0001:0002:bbbb:0:0:2'), '2001:db8:1:2');
    assert.equal(addressOf('2001:db8::1'), '2001:db8:0:0');
    assert.equal(addressOf('203.0.113.7'), '203.0.113.7');
  });

  it('holds one address to so many forms an hour, each form on its own', async () => {
    const { database, DB } = site();
    const send = (form: string, ip = '203.0.113.7', at = NOW) => waitForForm(
      new Request('https://adrianrasmussen.com/api/inquire', { method: 'POST', headers: { 'cf-connecting-ip': ip } }),
      { DB }, undefined, form, 20, at,
    );
    for (let i = 0; i < 20; i += 1) assert.equal(await send('inquire'), 0);
    assert.equal(await send('inquire'), 3600);
    assert.equal(await send('subscribe'), 0);
    assert.equal(await send('inquire', '203.0.113.8'), 0);
    assert.equal(await send('inquire', '203.0.113.7', NOW + 60 * MINUTE), 0);
    assert.doesNotMatch(JSON.stringify(database.prepare('SELECT * FROM rate_limit_hits').all()), /203\.0/);
  });

  it('scrambles a guest address with the secret of the site', async () => {
    const one = await ipHashFor('203.0.113.7', { REGISTRY_STEP_UP_SECRET: 'a'.repeat(32) });
    assert.equal(one, await ipHashFor('203.0.113.7', { REGISTRY_STEP_UP_SECRET: 'a'.repeat(32) }));
    assert.notEqual(one, await ipHashFor('203.0.113.7', { REGISTRY_STEP_UP_SECRET: 'b'.repeat(32) }));
    assert.doesNotMatch(one, /203/);
  });
});
