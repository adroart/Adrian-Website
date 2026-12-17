// Link previews for /invoice/:token.
//
// The invoice page is a client-rendered React route, so WhatsApp, iMessage and
// other link crawlers only ever saw the homepage <head>: every invoice shared as
// the same artwork card with the site tagline. This builds invoice-specific tags
// from the stored invoice so a shared link reads as what it is.
//
// Only public fields go in: invoice number, job title, client name, amount due.
// Never the client's email, location, notes or payment details.

import { amountDueAtMilestone, formatMoney } from '../../../components/invoices/invoiceUtils.ts';

export const SITE = 'https://adrianrasmussen.com';
export const INVOICE_OG_IMAGE = `${SITE}/og/invoice.png`;

const GENERIC = {
  title: 'Invoice · Adrian Rasmussen',
  description: 'A private invoice from Adrian Rasmussen. Open the link to see the details and how to pay.',
};

function clean(value, max) {
  const flat = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:·-]+$/, '')}…`;
}

function amountDue(invoice) {
  const total = Number(invoice.totalCents) || 0;
  const paid = Number(invoice.amountPaidCents) || 0;
  if (invoice.status === 'paid' || (total > 0 && paid >= total)) return 0;
  if (paid > 0) {
    const schedule = Array.isArray(invoice.paymentSchedule) ? invoice.paymentSchedule : [];
    const atStep = amountDueAtMilestone(total, paid, schedule, Number(invoice.currentStepIndex) || 0);
    return atStep ?? Math.max(0, total - paid);
  }
  return Number(invoice.dueTodayCents) || total;
}

/** invoice: serialized public invoice (serializeInvoiceRow), or null when not shareable. */
export function invoiceMeta(invoice) {
  if (!invoice) return { ...GENERIC };
  const number = clean(invoice.invoiceNumber, 40);
  const job = clean(invoice.jobTitle, 90);
  const title = [`Invoice ${number}`, job].filter(Boolean).join(' · ');

  const due = amountDue(invoice);
  const currency = invoice.currency || 'USD';
  const steps = Array.isArray(invoice.paymentSchedule) ? invoice.paymentSchedule : [];
  const step = steps[Number(invoice.currentStepIndex) || 0];
  const timing = clean(step?.dueTiming || '', 40).toLowerCase();
  const amountText = due > 0
    ? `${formatMoney(due, currency)} ${timing && timing.startsWith('due') ? timing : 'due'}`
    : 'Paid in full, thank you';

  const parts = [
    invoice.clientName ? `For ${clean(invoice.clientName, 60)}` : '',
    amountText,
    'from Adrian Rasmussen',
  ].filter(Boolean);
  const description = `${parts.join(' · ')}. Open to see the details and how to pay.`;
  return { title: clean(title, 120), description: clean(description, 200) };
}

const esc = value => String(value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The tags this page owns. Existing copies in the app shell are removed first. */
export function invoiceHeadTags(meta, url) {
  const tags = [
    `<meta name="robots" content="noindex, nofollow, noarchive" />`,
    `<meta name="description" content="${esc(meta.description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Adrian Rasmussen" />`,
    `<meta property="og:title" content="${esc(meta.title)}" />`,
    `<meta property="og:description" content="${esc(meta.description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${INVOICE_OG_IMAGE}" />`,
    `<meta property="og:image:type" content="image/png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="Invoice from Adrian Rasmussen" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(meta.title)}" />`,
    `<meta name="twitter:description" content="${esc(meta.description)}" />`,
    `<meta name="twitter:image" content="${INVOICE_OG_IMAGE}" />`,
  ];
  return tags.join('\n    ');
}

/** Selectors for shell tags that invoiceHeadTags replaces. */
export const REPLACED_HEAD_SELECTORS = [
  'meta[name="description"]',
  'meta[name="robots"]',
  'meta[property^="og:"]',
  'meta[name^="twitter:"]',
  'link[rel="canonical"]',
  'script[type="application/ld+json"]',
];


