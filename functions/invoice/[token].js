// /invoice/:token: serve the app shell with invoice-specific link-preview tags.
// The React page still renders the invoice in the browser exactly as before.
// See functions/api/_lib/invoiceMeta.js for why this exists.

import { serializeInvoiceRow } from '../api/_lib/invoices.js';
import {
  REPLACED_HEAD_SELECTORS,
  SITE,
  invoiceHeadTags,
  invoiceMeta,
} from '../api/_lib/invoiceMeta.js';

const TOKEN = /^[a-zA-Z0-9_-]{16,80}$/;

async function findSharedInvoice(env, token) {
  if (!env.DB || !TOKEN.test(token)) return null;
  try {
    // Same visibility rule as the public invoice API: drafts and voided
    // invoices are never described to a crawler.
    const row = await env.DB
      .prepare(`SELECT * FROM invoices WHERE public_token = ?1
        AND sent_at IS NOT NULL AND total_cents > 0 AND status NOT IN ('draft', 'void')`)
      .bind(token)
      .first();
    return row ? serializeInvoiceRow(row) : null;
  } catch {
    return null;
  }
}

export async function onRequestGet({ request, env, params }) {
  const token = typeof params.token === 'string' ? params.token.trim() : '';
  const shell = await env.ASSETS.fetch(new URL('/', request.url));
  if (!shell.ok) return shell;

  const invoice = await findSharedInvoice(env, token);
  const meta = invoiceMeta(invoice);
  const url = `${SITE}/invoice/${TOKEN.test(token) ? token : ''}`;

  let rewriter = new HTMLRewriter()
    .on('title', { element(el) { el.setInnerContent(meta.title); } })
    .on('head', { element(el) { el.append(`\n    ${invoiceHeadTags(meta, url)}\n  `, { html: true }); } });
  for (const selector of REPLACED_HEAD_SELECTORS) {
    rewriter = rewriter.on(`head ${selector}`, { element(el) { el.remove(); } });
  }

  const headers = new Headers(shell.headers);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  // Status changes (sent, paid) should show up on the next share.
  headers.set('Cache-Control', 'private, no-store');
  headers.delete('ETag');
  headers.delete('Content-Length');
  return rewriter.transform(new Response(shell.body, { status: 200, headers }));
}
