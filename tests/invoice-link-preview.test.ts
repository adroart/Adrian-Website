import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { INVOICE_OG_IMAGE, invoiceHeadTags, invoiceMeta } from '../functions/api/_lib/invoiceMeta.js';

const sent = {
  invoiceNumber: 'AR-2026-005',
  status: 'sent',
  clientName: 'Starielle',
  clientEmail: 'client@example.com',
  clientLocation: 'Bali',
  jobTitle: 'Custom laser-cut art installation with lighting, final balance',
  currency: 'USD',
  totalCents: 538070,
  dueTodayCents: 288070,
  amountPaidCents: 0,
  currentStepIndex: 1,
  paymentSchedule: [
    { label: 'Deposit (50%)', amountCents: 250000, dueTiming: 'Paid February 2026' },
    { label: 'Final balance', amountCents: 288070, dueTiming: 'Due now' },
  ],
  notes: 'private note',
};

describe('invoice link previews', () => {
  it('names the invoice, the client and the amount due', () => {
    const meta = invoiceMeta(sent);
    assert.equal(meta.title, 'Invoice AR-2026-005 · Custom laser-cut art installation with lighting, final balance');
    assert.equal(meta.description, 'For Starielle · $2,880.70 due now · from Adrian Rasmussen. Open to see the details and how to pay.');
  });

  it('never leaks email, location or notes', () => {
    const html = invoiceHeadTags(invoiceMeta(sent), 'https://adrianrasmussen.com/invoice/abc');
    for (const secret of ['client@example.com', 'Bali', 'private note']) assert.ok(!html.includes(secret), secret);
  });

  it('says paid in full once paid', () => {
    const meta = invoiceMeta({ ...sent, status: 'paid', amountPaidCents: 538070 });
    assert.match(meta.description, /Paid in full/);
  });

  it('uses the balance after a partial payment', () => {
    const meta = invoiceMeta({ ...sent, amountPaidCents: 250000, currentStepIndex: 1 });
    assert.match(meta.description, /\$2,880\.70 due now/);
  });

  it('describes an unsent or unknown invoice without details', () => {
    const meta = invoiceMeta(null);
    assert.equal(meta.title, 'Invoice · Adrian Rasmussen');
    assert.ok(!/\$/.test(meta.description));
  });

  it('marks the page noindex, uses the invoice card and escapes text', () => {
    const html = invoiceHeadTags(invoiceMeta({ ...sent, clientName: 'A "quoted" <name>' }), 'https://adrianrasmussen.com/invoice/abc');
    assert.match(html, /name="robots" content="noindex/);
    assert.ok(html.includes(`property="og:image" content="${INVOICE_OG_IMAGE}"`));
    assert.ok(html.includes('A &quot;quoted&quot; &lt;name&gt;'));
    assert.ok(!html.includes('—'));
  });

  it('routes /invoice/* through Pages Functions', () => {
    const routes = JSON.parse(readFileSync('public/_routes.json', 'utf8'));
    assert.ok(routes.include.includes('/invoice/*'));
  });
});
