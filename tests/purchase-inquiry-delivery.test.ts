import assert from 'node:assert/strict';
import { it } from 'node:test';
import { onRequestPost } from '../functions/api/inquire.js';

it('includes the exact artwork and optional shipping destination in the studio email', async (t) => {
  const send = t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 'fixture-email' }));
  const response = await onRequestPost({
    request: new Request('https://adrianrasmussen.com/api/inquire', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.48' },
      body: JSON.stringify({
        inquiryType: 'purchase', name: 'Test Collector', email: 'buyer@example.test',
        pieceId: 'UL-102', pieceTitle: 'Doorways Of The Unknown - 48', purchaseSize: '90 cm',
        source: 'mandalacodes', cardNumber: 48,
        location: 'Toronto, Canada M5V & nearby',
      }),
    }),
    env: { RESEND_API_KEY: 're_test_fixture', INQUIRY_TO_EMAIL: 'studio@example.test' },
  });
  assert.equal(response.status, 200);
  assert.equal(send.mock.callCount(), 1);
  const delivery = send.mock.calls[0].arguments as unknown as [string, RequestInit];
  const email = JSON.parse(String(delivery[1].body));
  assert.equal(email.reply_to, 'buyer@example.test');
  assert.match(email.html, /Artwork ID.*UL-102/);
  assert.match(email.html, /Source.*Mandala Codes.*Card 48/);
  assert.match(email.html, /Shipping destination.*Toronto, Canada M5V &amp; nearby/);
});

it('keeps a canonical reference on a similar-artwork inquiry and ignores unsupported referrals', async (t) => {
  const send = t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 'fixture-email' }));
  const submit = async (body: object) => onRequestPost({
    request: new Request('https://adrianrasmussen.com/api/inquire', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.51' },
      body: JSON.stringify({
        name: 'Test Collector', email: 'buyer@example.test', commissionType: 'personal', vision: 'A similar piece.',
        ...body,
      }),
    }),
    env: { RESEND_API_KEY: 're_test_fixture' },
  });

  for (const body of [
    { pieceId: 'UL-102', pieceTitle: 'Unverified title' },
    { pieceId: 'UL-102', source: 'mandalacodes', cardNumber: 49 },
    { pieceId: 'UL-999', source: 'mandalacodes', cardNumber: 48 },
    { pieceId: 'UL-102', source: 'unsupported', cardNumber: 48 },
    {},
  ]) {
    assert.equal((await submit(body)).status, 200);
  }
  const html = send.mock.calls.map(call => {
    const delivery = call.arguments as unknown as [string, RequestInit];
    return JSON.parse(String(delivery[1].body)).html as string;
  });
  assert.match(html[0], /Reference artwork.*Doorways Of The Unknown - 48.*Reference artwork ID.*UL-102/);
  assert.doesNotMatch(html[0], /Unverified title/);
  for (const message of html.slice(1)) assert.doesNotMatch(message, /Mandala Codes|Card 48|Card 49|UL-999/);
  assert.doesNotMatch(html.at(-1)!, /Reference artwork/);
});

type Statement = { sql: string; args: unknown[] };
const fakeDb = (opts: { missingTable?: boolean } = {}) => {
  const statements: Statement[] = [];
  return {
    statements,
    prepare(sql: string) {
      return {
        bind: (...args: unknown[]) => ({
          run: async () => {
            if (opts.missingTable) throw new Error('D1_ERROR: no such table: inquiries');
            statements.push({ sql, args });
            return { success: true };
          },
        }),
      };
    },
  };
};
const inquiryRequest = (ip: string) => new Request('https://adrianrasmussen.com/api/inquire', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
  body: JSON.stringify({
    inquiryType: 'purchase', name: 'Test Collector', email: 'buyer@example.test',
    pieceId: 'UL-102', purchaseSize: '90 cm', purchasePrice: '$900', location: 'Toronto',
  }),
});

it('stores the inquiry before emailing and records that the email was sent', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 'fixture-email' }));
  const DB = fakeDb();
  const response = await onRequestPost({
    request: inquiryRequest('192.0.2.61'),
    env: { RESEND_API_KEY: 're_test_fixture', DB },
  });
  assert.equal(response.status, 200);
  assert.match(DB.statements[0].sql, /INSERT INTO inquiries/);
  assert.equal(DB.statements[0].args[2], 'purchase');
  assert.equal(DB.statements[0].args[3], 'Test Collector');
  assert.equal(DB.statements[0].args[6], 'UL-102');
  assert.match(DB.statements[1].sql, /UPDATE inquiries/);
  assert.equal(DB.statements[1].args[0], 'sent');
});

it('still emails when the inquiries table does not exist yet', async (t) => {
  const send = t.mock.method(globalThis, 'fetch', async () => Response.json({ id: 'fixture-email' }));
  t.mock.method(console, 'error', () => {});
  const response = await onRequestPost({
    request: inquiryRequest('192.0.2.62'),
    env: { RESEND_API_KEY: 're_test_fixture', DB: fakeDb({ missingTable: true }) },
  });
  assert.equal(response.status, 200);
  assert.equal(send.mock.callCount(), 1);
});

it('keeps the inquiry and says so when the email fails', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ message: 'down' }, { status: 500 }));
  t.mock.method(console, 'error', () => {});
  const DB = fakeDb();
  const response = await onRequestPost({
    request: inquiryRequest('192.0.2.63'),
    env: { RESEND_API_KEY: 're_test_fixture', DB },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, emailed: false });
  assert.equal(DB.statements[1].args[0], 'failed');
});

it('keeps the inquiry when the mail key is missing, and refuses only when it could not be kept', async (t) => {
  const send = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  const DB = fakeDb();
  const kept = await onRequestPost({ request: inquiryRequest('192.0.2.65'), env: { DB } });
  assert.equal(kept.status, 200);
  assert.deepEqual(await kept.json(), { ok: true, emailed: false });
  assert.match(DB.statements[0].sql, /INSERT INTO inquiries/);
  assert.equal(DB.statements[1].args[0], 'failed');
  const lost = await onRequestPost({ request: inquiryRequest('192.0.2.66'), env: {} });
  assert.equal(lost.status, 503);
  assert.equal(send.mock.callCount(), 0);
});

it('still reports an error when the email fails and nothing was stored', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({}, { status: 500 }));
  t.mock.method(console, 'error', () => {});
  const response = await onRequestPost({
    request: inquiryRequest('192.0.2.64'),
    env: { RESEND_API_KEY: 're_test_fixture' },
  });
  assert.equal(response.status, 502);
});
