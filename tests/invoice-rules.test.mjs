// What an invoice must have before it can be saved, and what may never reach
// the person paying it.
//
// Run note: `npx tsx --test tests/invoice-rules.test.mjs`.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildPaymentSnapshot,
  generateInvoiceNumber,
  normalizeInvoiceInput,
  normalizePaymentPresetInput,
  serializeInvoiceRow,
  serializeStudioInvoiceRow,
  validateInvoice,
  validatePaymentPreset,
} from '../functions/api/_lib/invoices.js';

const bank = { id: 3, label: 'Bank', method: 'bank', currency: 'USD', details: 'made-up account' };
const complete = {
  invoiceNumber: 'AR-2026-001',
  clientName: 'Ada',
  jobTitle: 'A commission',
  jobDescription: 'One sculpture',
  lineItems: [{ description: 'Sculpture', amountCents: 100_00 }],
  paymentSchedule: [
    { label: 'Deposit', amountCents: 40_00 },
    { label: 'Balance', amountCents: 60_00 },
  ],
};
const check = (change = {}, presets = [bank]) => validateInvoice(normalizeInvoiceInput({ ...complete, ...change }, presets));

describe('an invoice is refused until it is complete', () => {
  it('accepts a complete one', () => assert.equal(check(), null));

  for (const [missing, change, answer] of [
    ['number', { invoiceNumber: ' ' }, 'invoice_number_required'],
    ['client', { clientName: '' }, 'client_name_required'],
    ['title', { jobTitle: undefined }, 'job_title_required'],
    ['description', { jobDescription: '' }, 'job_description_required'],
    ['work to pay for', { lineItems: [{ description: 'Free', amountCents: 0 }] }, 'line_items_required'],
    ['payment plan', { paymentSchedule: 'soon' }, 'payment_schedule_required'],
  ]) {
    it(`refuses one without a ${missing}`, () => assert.equal(check(change), answer));
  }

  it('refuses one that gives no way to pay', () => {
    assert.equal(check({}, []), 'payment_options_required');
    assert.equal(check({}, [{ label: 'Bank' }]), 'payment_options_required');
  });

  it('refuses one that asks for nothing today', () => {
    const invoice = normalizeInvoiceInput(complete, [bank]);
    assert.equal(validateInvoice({ ...invoice, dueTodayCents: 0 }), 'due_today_required');
  });
});

describe('the amounts asked for', () => {
  const amounts = (change) => {
    const { subtotalCents, totalCents, dueTodayCents } = normalizeInvoiceInput({ ...complete, ...change }, [bank]);
    return { subtotalCents, totalCents, dueTodayCents };
  };

  it('asks today for the current step, not the whole amount', () => {
    assert.deepEqual(amounts({}), { subtotalCents: 100_00, totalCents: 100_00, dueTodayCents: 40_00 });
    assert.equal(amounts({ currentStepIndex: 1 }).dueTodayCents, 60_00);
  });

  it('keeps to a real step and a real number when given nonsense', () => {
    assert.equal(amounts({ currentStepIndex: 99 }).dueTodayCents, 60_00);
    assert.equal(amounts({ currentStepIndex: 'x' }).dueTodayCents, 40_00);
    assert.equal(amounts({ totalCents: -5 }).totalCents, 0);
  });
});

describe('ways to pay', () => {
  it('needs a name and something to pay with', () => {
    const preset = (input) => validatePaymentPreset(normalizePaymentPresetInput(input));
    assert.equal(preset({ details: 'made-up account' }), 'label_required');
    assert.equal(preset({ label: 'Bank' }), 'payment_details_required');
    assert.equal(preset({ label: 'Wise', url: 'https://example.test/pay' }), null);
  });

  it('never lets a pay link run code', () => {
    // eslint-disable-next-line no-script-url
    for (const url of ['javascript:alert(1)', ' JavaScript:alert(1)', 'java\nscript:alert(1)', 'data:text/html,x']) {
      assert.equal(normalizePaymentPresetInput({ label: 'x', url }).url, '', url);
      assert.equal(buildPaymentSnapshot({ label: 'x', url }).url, '', url);
    }
    assert.equal(buildPaymentSnapshot({ label: 'x', url: 'https://example.test/pay' }).url, 'https://example.test/pay');
  });

  it('reads on and off the way forms and the database write them', () => {
    const active = (isActive) => normalizePaymentPresetInput({ isActive }).isActive;
    assert.deepEqual([1, '1', 'true', true, undefined].map(active), [true, true, true, true, true]);
    assert.deepEqual([0, '0', 'false', false].map(active), [false, false, false, false]);
    const first = (isDefault) => normalizePaymentPresetInput({ isDefault }).isDefault;
    assert.deepEqual([1, '1', 'true', undefined].map(first), [true, true, true, false]);
  });
});

describe('what the person paying can see', () => {
  const row = {
    id: 1, public_token: 'token', status: 'sent', source_quote_id: 9,
    source_quote_json: '{"note":"studio only"}', line_items_json: '{broken',
    payment_snapshot_json: '{"label":"Bank"}', payment_options_json: '[]',
  };

  it('keeps the studio copy of the quote in the studio', () => {
    assert.doesNotMatch(JSON.stringify(serializeInvoiceRow(row)), /studio only|sourceQuote/);
    assert.deepEqual(serializeStudioInvoiceRow(row).sourceQuote, { note: 'studio only' });
    assert.equal('sourceQuote' in serializeStudioInvoiceRow({ ...row, source_quote_id: null }), false);
  });

  it('still opens when a saved part is damaged, and still says how to pay', () => {
    const invoice = serializeInvoiceRow(row);
    assert.deepEqual(invoice.lineItems, []);
    assert.deepEqual(invoice.paymentOptions, [{ label: 'Bank' }]);
    assert.equal(serializeInvoiceRow(null), null);
  });
});

describe('invoice numbers', () => {
  const day = new Date('2026-06-01T00:00:00Z');
  it('count up within a year and start again in the next', () => {
    assert.equal(generateInvoiceNumber('AR-2026-009', day), 'AR-2026-010');
    assert.equal(generateInvoiceNumber('AR-2025-040', day), 'AR-2026-001');
    assert.equal(generateInvoiceNumber('VIEW-1-ABC', day), 'AR-2026-001');
  });
});
