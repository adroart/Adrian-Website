/**
 * The buyer chooses to pay in full or in two payments, on their own invoice.
 *   POST /api/invoices/:token/plan   { plan: 'single' | 'two_part' }
 *
 * Without this the choice lived only in the buyer's browser: after the first
 * half was recorded the invoice asked for the rest at once. It changes how the
 * agreed total is divided, never the total, and only where the studio offered
 * the choice and nothing has been paid yet.
 */
import { jsonResponse } from '../../_lib/admin.js';
import { rateLimit, clientIp } from '../../_lib/ratelimit.js';
import { serializeInvoiceRow } from '../../_lib/invoices.js';
import { buildPaymentSchedule } from '../../../../components/invoices/invoiceUtils.ts';

export async function onRequestPost({ request, env, params }) {
  if (!env.DB) return jsonResponse({ ok: false, error: 'db_not_configured' }, 503);
  const token = typeof params.token === 'string' ? params.token.trim() : '';
  if (!/^[a-zA-Z0-9_-]{16,80}$/.test(token)) return jsonResponse({ ok: false, error: 'not_found' }, 404);
  if (!rateLimit(`invoice-plan:${token}:${clientIp(request)}`, { max: 30, windowMs: 60 * 60_000 }).allowed) {
    return jsonResponse({ ok: false, error: 'too_many_requests' }, 429);
  }

  const body = await request.json().catch(() => null);
  if (body?.plan !== 'single' && body?.plan !== 'two_part') {
    return jsonResponse({ ok: false, error: 'invalid_input' }, 400);
  }

  const current = await env.DB.prepare(`SELECT total_cents FROM invoices WHERE public_token = ?1
    AND sent_at IS NOT NULL AND total_cents > 0 AND status NOT IN ('draft', 'void')`).bind(token).first();
  if (!current) return jsonResponse({ ok: false, error: 'not_found' }, 404);

  const schedule = buildPaymentSchedule(current.total_cents, body.plan);
  // The guards sit in the write: a payment or a studio edit can land after the read.
  const row = await env.DB.prepare(`UPDATE invoices SET
      payment_schedule_json = ?2, due_today_cents = ?3, current_step_index = 0,
      updated_at = MAX(unixepoch(), updated_at + 1)
    WHERE public_token = ?1 AND status = 'sent' AND offer_payment_choice = 1
      AND amount_paid_cents = 0 AND total_cents = ?4
    RETURNING *`).bind(token, JSON.stringify(schedule), schedule[0].amountCents, current.total_cents).first();
  if (!row) return jsonResponse({ ok: false, error: 'plan_locked' }, 409);
  return jsonResponse({ ok: true, invoice: serializeInvoiceRow(row) });
}
