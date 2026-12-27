/**
 * The buyer says the piece arrived, or that it arrived damaged.
 *   POST /api/invoices/:token/arrival   { damaged: boolean, note?: string }
 *
 * Kept with the invoice first; the letter to the studio is only a nudge, so a
 * mail failure never loses what the buyer said.
 */
import { jsonResponse } from '../../_lib/admin.js';
import { deliveryStatus, recordArrival } from '../../_lib/invoiceDelivery.js';
import { rateLimit, clientIp } from '../../_lib/ratelimit.js';

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function tellStudio(env, invoice, damaged, note) {
  if (!env.RESEND_API_KEY || env.RESEND_API_KEY.startsWith('re_test_')) return;
  const what = damaged ? 'arrived damaged' : 'arrived';
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: `Adrian Rasmussen Art <${env.RESEND_FROM_EMAIL || 'noreply@adrianrasmussen.com'}>`,
      to: [env.INQUIRY_TO_EMAIL || 'hello@adrianrasmussen.com'],
      subject: `${invoice.job_title} ${what}`.replace(/[\r\n]+/g, ' '),
      html: `<p>${escapeHtml(invoice.client_name)} says ${escapeHtml(invoice.job_title)} ${what}.</p>
        ${damaged ? `<p>${escapeHtml(note).replace(/\n/g, '<br>')}</p>` : ''}
        <p><a href="https://adrianrasmussen.com/admin/invoices?invoiceId=${invoice.id}">Open the invoice</a></p>`,
    }),
  });
  if (!response.ok) throw new Error(`mail ${response.status}`);
}

export async function onRequestPost({ request, env, params }) {
  if (!env.DB) return jsonResponse({ ok: false, error: 'db_not_configured' }, 503);
  const token = typeof params.token === 'string' ? params.token.trim() : '';
  if (!/^[a-zA-Z0-9_-]{16,80}$/.test(token)) return jsonResponse({ ok: false, error: 'not_found' }, 404);
  if (!rateLimit(`invoice-arrival:${token}:${clientIp(request)}`, { max: 10, windowMs: 60 * 60_000 }).allowed) {
    return jsonResponse({ ok: false, error: 'too_many_requests' }, 429);
  }
  const body = await request.json().catch(() => null);
  if (typeof body?.damaged !== 'boolean') return jsonResponse({ ok: false, error: 'invalid_input' }, 400);

  const invoice = await env.DB.prepare(`SELECT id, client_name, job_title FROM invoices
    WHERE public_token = ?1 AND sent_at IS NOT NULL AND status = 'paid'`).bind(token).first();
  if (!invoice) return jsonResponse({ ok: false, error: 'not_found' }, 404);

  let delivery;
  try {
    delivery = await recordArrival(env, invoice.id, { damaged: body.damaged, note: body.note });
  } catch (error) {
    if (!error?.code) throw error;
    return jsonResponse({ ok: false, error: error.code }, deliveryStatus(error.code));
  }
  try {
    await tellStudio(env, invoice, body.damaged, String(body.note ?? '').trim());
  } catch (error) {
    console.error('arrival letter failed:', error);
  }
  return jsonResponse({ ok: true, delivery });
}
