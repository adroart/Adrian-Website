// Messaging apps can cache previews. Only the sender and invoice number belong
// here, even when the recipient can see more after opening the link.
export function invoiceMeta(invoice) {
  const number = invoice?.invoiceNumber?.replace(/\s+/g, ' ').trim();
  return {
    title: number ? `Invoice ${number}` : 'Invoice',
    description: 'From Adrian Rasmussen',
  };
}

const esc = value => String(value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The tags this page owns. Existing copies in the app shell are removed first. */
export function invoiceHeadTags(meta) {
  const tags = [
    `<meta name="robots" content="noindex, nofollow, noarchive" />`,
    `<meta name="description" content="${esc(meta.description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Adrian Rasmussen" />`,
    `<meta property="og:title" content="${esc(meta.title)}" />`,
    `<meta property="og:description" content="${esc(meta.description)}" />`,
    `<meta name="twitter:card" content="summary" />`,
    `<meta name="twitter:title" content="${esc(meta.title)}" />`,
    `<meta name="twitter:description" content="${esc(meta.description)}" />`,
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
