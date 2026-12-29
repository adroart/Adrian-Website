import assert from 'node:assert/strict';
import { it, type TestContext } from 'node:test';
import { readFileSync } from 'node:fs';
import { onRequestPost } from '../functions/api/inquire.js';
import { firstReply, plainName } from '../functions/api/_lib/firstReply.js';

type Mail = { to: string[]; subject: string; text?: string; html: string; reply_to?: string };

function mailbox(t: TestContext, answer: (mail: Mail) => Response = () => Response.json({ id: 'fixture' })) {
  const sent: Mail[] = [];
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    const mail = JSON.parse(String(init.body)) as Mail;
    sent.push(mail);
    return answer(mail);
  });
  return sent;
}

let place = 0;
const ask = (body: object, { origin = 'https://adrianrasmussen.com', env = {} } = {}) => onRequestPost({
  request: new Request('https://adrianrasmussen.com/api/inquire', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin, 'CF-Connecting-IP': `198.51.100.${(place += 1)}` },
    body: JSON.stringify({ inquiryType: 'purchase', name: 'Test Collector', pieceId: 'UL-102', ...body }),
  }),
  env: { RESEND_API_KEY: 're_test_fixture', INQUIRY_TO_EMAIL: 'studio@example.test', ...env },
});

it('uses exactly the words Adrian settled', () => {
  const [piece, commission] = readFileSync('todo/plans/first-reply.md', 'utf8').match(/(^>.*\n)+/gm)!
    .map((letter) => letter.trim().split('\n').map((line) => line.slice(1).trim()).join('\n')
      .split('\n\n').map((part) => part.replaceAll('\n', ' ')).join('\n\n').replace('[name]', 'Mira'));
  assert.equal(firstReply({ name: 'Mira', title: 'We Rise' }).text, piece.replace('[piece]', 'We Rise'));
  assert.equal(firstReply({ name: 'Mira' }).text, commission);
});

it('thanks the person after his own copy, with answers going to him', async (t) => {
  const sent = mailbox(t);
  assert.equal((await ask({ email: 'one@example.test' })).status, 200);
  assert.deepEqual(sent.map((mail) => mail.to[0]), ['studio@example.test', 'one@example.test']);
  assert.equal(sent[1].reply_to, 'hello@adrianrasmussen.com');
  assert.match(sent[1].text!, /^Hello Test Collector,\n\nThank you for asking about Doorways Of The Unknown\. /);
});

it('answers a commission with its own letter, even one that points at a piece', async (t) => {
  const sent = mailbox(t);
  const wish = { inquiryType: '', commissionType: 'personal', vision: 'A piece.' };
  await ask({ ...wish, email: 'six@example.test', pieceId: undefined });
  await ask({ ...wish, email: 'seven@example.test' });
  const letters = sent.filter((mail) => mail.to[0] !== 'studio@example.test');
  assert.deepEqual(letters.map((mail) => mail.to[0]), ['six@example.test', 'seven@example.test']);
  for (const letter of letters) {
    assert.equal(letter.subject, 'Your note has reached me');
    assert.match(letter.text!, /^Hello Test Collector,\n\nYour note has reached me/);
    assert.equal(letter.reply_to, 'hello@adrianrasmussen.com');
  }
});

it('stays quiet for an unknown piece, or when his own copy failed', async (t) => {
  const sent = mailbox(t, (mail) => (mail.reply_to === 'fails@example.test' ? new Response('{}', { status: 500 }) : Response.json({})));
  await ask({ email: 'two@example.test', pieceId: 'UL-999' });
  assert.equal((await ask({ email: 'fails@example.test' })).status, 502);
  assert.ok(sent.every((mail) => mail.to[0] === 'studio@example.test'));
});

it('never fails the request when the thank-you cannot go', async (t) => {
  mailbox(t, (mail) => { if (mail.to[0] === 'three@example.test') throw new Error('down'); return Response.json({}); });
  assert.equal((await ask({ email: 'three@example.test' })).status, 200);
});

it('writes to one address three times a day at most', async (t) => {
  const sent = mailbox(t);
  for (let i = 0; i < 5; i += 1) assert.equal((await ask({ email: i % 2 ? 'Four@example.test' : 'four@example.test' })).status, 200);
  assert.equal(sent.filter((mail) => mail.to[0].toLowerCase() === 'four@example.test').length, 3);
});

it('writes only to the test list from a preview', async (t) => {
  const sent = mailbox(t);
  const from = { origin: 'https://v2.adrian-website-421.pages.dev', env: { LETTER_TEST_RECIPIENTS: 'mine@example.test' } };
  await ask({ email: 'five@example.test' }, from);
  await ask({ email: 'mine@example.test' }, from);
  assert.deepEqual(sent.map((mail) => mail.to[0]).filter((to) => to !== 'studio@example.test'), ['mine@example.test']);
});

it('keeps real names and leaves out anything else', () => {
  for (const name of ['Mira', "Siobhán O'Neill", 'J. R. Smith', 'Anne-Marie', '李小龙', 'José']) assert.equal(plainName(name), name);
  for (const name of ['Win at evil.com', 'https://evil.test', 'a@b.test', 'Hi\nBuy now', '<b>x</b>', 'x'.repeat(61), '']) assert.equal(plainName(name), '');
});
