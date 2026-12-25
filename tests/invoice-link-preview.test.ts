import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { invoiceHeadTags, invoiceMeta } from '../functions/api/_lib/invoiceMeta.js';

const sent = {
  invoiceNumber: 'AR-2026-005',
  status: 'sent',
  clientName: 'Example collector',
  clientEmail: 'client@example.com',
  clientLocation: 'Private address',
  jobTitle: 'Custom installation',
  currency: 'USD',
  totalCents: 538070,
  dueTodayCents: 288070,
  amountPaidCents: 0,
  paymentSchedule: [{ label: 'Deposit', amountCents: 288070, dueTiming: 'Due now' }],
  notes: 'private note',
};

describe('invoice link previews', () => {
  it('shows only the sender and invoice number in page and social metadata', () => {
    const meta = invoiceMeta(sent);
    assert.deepEqual(meta, { title: 'Invoice AR-2026-005', description: 'From Adrian Rasmussen' });
    const html = invoiceHeadTags(meta);
    for (const attr of ['property="og:title"', 'name="twitter:title"']) {
      assert.ok(html.includes(`${attr} content="Invoice AR-2026-005"`));
    }
    for (const attr of ['name="description"', 'property="og:description"', 'name="twitter:description"']) {
      assert.ok(html.includes(`${attr} content="From Adrian Rasmussen"`));
    }
    assert.doesNotMatch(html, /og:image|twitter:image|og:url|Example collector|client@example|Private address|Custom installation|private note|Deposit|Due now|288070|538070|\$/);
  });

  it('keeps exactly the same preview after partial and full payment', () => {
    const expected = invoiceHeadTags(invoiceMeta({ invoiceNumber: sent.invoiceNumber }));
    for (const invoice of [sent, { ...sent, amountPaidCents: 250000 }, { ...sent, status: 'paid', amountPaidCents: 538070 }]) {
      assert.equal(invoiceHeadTags(invoiceMeta(invoice)), expected);
    }
  });

  it('uses a generic sender preview for unavailable or unnumbered invoices', () => {
    for (const invoice of [null, { invoiceNumber: '  ' }]) {
      assert.deepEqual(invoiceMeta(invoice), { title: 'Invoice', description: 'From Adrian Rasmussen' });
    }
  });

  it('marks the page noindex and escapes invoice numbers', () => {
    const html = invoiceHeadTags(invoiceMeta({ invoiceNumber: 'A "quoted" <number> & 2' }));
    assert.match(html, /name="robots" content="noindex, nofollow, noarchive"/);
    assert.ok(html.includes('A &quot;quoted&quot; &lt;number&gt; &amp; 2'));
    assert.ok(!html.includes('<number>'));
  });

  it('routes /invoice/* through Pages Functions', () => {
    const routes = JSON.parse(readFileSync('public/_routes.json', 'utf8'));
    assert.ok(routes.include.includes('/invoice/*'));
  });
});
