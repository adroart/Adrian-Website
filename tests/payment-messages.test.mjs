// Stripe tells the site that an order was paid by sending it a message. Anyone
// can send a message to that address, so an unsigned, altered or old one must
// change nothing.
//
// Run note: `npx tsx --test tests/payment-messages.test.mjs`.

import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { describe, it } from 'node:test';

import { verifyStripeWebhook } from '../functions/api/_lib/stripe.js';
import { onRequest } from '../functions/api/stripe/webhook.js';

const secret = 'made-up-for-this-test';
const paid = JSON.stringify({ type: 'checkout.session.completed', data: { object: { id: 'cs_1', payment_status: 'paid' } } });
const now = () => Math.floor(Date.now() / 1000);
const sign = (body, time = now(), key = secret) => `t=${time},v1=${createHmac('sha256', key).update(`${time}.${body}`).digest('hex')}`;
const message = (body, signature, method = 'POST') => new Request('https://example.test/api/stripe/webhook', {
  method,
  headers: signature ? { 'stripe-signature': signature } : {},
  ...(method === 'POST' ? { body } : {}),
});

const forged = [
  ['with no signature', () => message(paid, '')],
  ['signed by someone else', () => message(paid, sign(paid, now(), 'another-key'))],
  ['altered after it was signed', () => message(paid.replace('cs_1', 'cs_2'), sign(paid))],
  ['with only the start of a signature', () => message(paid, sign(paid).slice(0, -2))],
  ['with a signature that is not one', () => message(paid, `t=${now()},v1=zz`)],
  ['without a time', () => message(paid, sign(paid).replace(/^t=\d+,/, ''))],
  ['repeated ten minutes later', () => message(paid, sign(paid, now() - 600))],
  ['dated ten minutes ahead', () => message(paid, sign(paid, now() + 600))],
  ['signed but unreadable', () => message('{broken', sign('{broken'))],
];

describe('a message that says an order was paid', () => {
  it('is believed when Stripe signed it just now', async () => {
    const verified = await verifyStripeWebhook(message(paid, sign(paid)), { STRIPE_WEBHOOK_SECRET: secret });
    assert.equal(verified.event.data.object.id, 'cs_1');
  });

  for (const [what, build] of forged) {
    it(`is refused ${what}, and nothing is written`, async () => {
      let touched = false;
      const DB = { prepare() { touched = true; throw new Error('must not be reached'); } };
      const response = await onRequest({ request: build(), env: { STRIPE_WEBHOOK_SECRET: secret, DB } });
      assert.equal(response.status, 400);
      assert.equal(await response.text(), 'invalid_signature');
      assert.equal(touched, false);
    });
  }

  it('is refused while the shop has no signing key, rather than trusted', async () => {
    assert.equal(await verifyStripeWebhook(message(paid, sign(paid, now(), '')), {}), null);
    assert.equal((await onRequest({ request: message(paid, sign(paid)), env: { DB: {} } })).status, 503);
  });

  it('is only ever sent, never visited', async () => {
    assert.equal((await onRequest({ request: message('', '', 'GET'), env: {} })).status, 405);
  });
});
