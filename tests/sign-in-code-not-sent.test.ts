/**
 * A sign-in code whose email never left is said out loud
 * (functions/api/auth/[[path]].js), through the real Better Auth handler.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, it, mock } from 'node:test';

import { onRequest } from '../functions/api/auth/[[path]].js';

const origin = 'https://adrianrasmussen.com';
const schema = readFileSync(new URL('../migrations/002_better_auth.sql', import.meta.url), 'utf8');

async function ask(mail: () => Promise<Response>, type = 'sign-in', key: string | undefined = 'fixture') {
  mock.method(globalThis, 'fetch', mail);
  const DB = new DatabaseSync(':memory:');
  DB.exec(schema);
  DB.exec(`INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt)
    VALUES ('u1', 'Keeper', 'keeper@example.test', 1, '2026-12-25', '2026-12-25')`);
  const waiting: Promise<unknown>[] = [];
  const response = await onRequest({
    env: { DB, BETTER_AUTH_URL: origin, BETTER_AUTH_SECRET: 'Local-fixture-only-code-not-sent-secret-2026', RESEND_API_KEY: key },
    waitUntil: (promise: Promise<unknown>) => { waiting.push(promise); },
    request: new Request(`${origin}/api/auth/email-otp/send-verification-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin, 'cf-connecting-ip': `203.0.113.${Math.floor(Math.random() * 250)}` },
      body: JSON.stringify({ email: 'keeper@example.test', type }),
    }),
  });
  await Promise.allSettled(waiting);
  return { status: response.status, body: await response.json() as { success?: boolean; code?: string } };
}

describe('a sign-in code', () => {
  afterEach(() => mock.restoreAll());

  it('answers success once the email has left', async () => {
    const mail = mock.fn(async () => Response.json({ id: 'sent' }));
    assert.deepEqual(await ask(mail), { status: 200, body: { success: true } });
    assert.equal(mail.mock.callCount(), 1);
  });

  it('says so when the email is refused, cannot be reached, or has no key', async () => {
    for (const answer of [
      await ask(async () => new Response('no', { status: 422 })),
      await ask(async () => { throw new TypeError('network'); }),
      await ask(async () => Response.json({}), 'sign-in', ''),
    ]) {
      assert.equal(answer.status, 502);
      assert.equal(answer.body.code, 'CODE_NOT_SENT');
    }
  });

  it('never tells a stranger whether an address has an account', async () => {
    const mail = mock.fn(async () => new Response('no', { status: 422 }));
    assert.deepEqual(await ask(mail, 'forget-password'), { status: 200, body: { success: true } });
    assert.equal(mail.mock.callCount(), 1, 'it has an account, and the answer does not say so');
  });
});
