/**
 * The delivery that follows a paid invoice (table invoice_deliveries, 076).
 * Until that migration is applied, reads answer null and writes answer
 * `delivery_not_open`, so an invoice always still opens.
 */
const INSURANCE = new Set(['', 'insured', 'declined']);
const DAMAGE_NOTE_MAX = 2000;

function text(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function iso(seconds) {
  return Number(seconds) > 0 ? new Date(Number(seconds) * 1000).toISOString() : null;
}

function missingTable(error) {
  return /no such table:\s*invoice_deliveries/i.test(String(error?.message));
}

function fail(code) {
  throw Object.assign(new Error(code), { code });
}

function serialize(row) {
  if (!row) return null;
  return {
    carrier: row.carrier,
    trackingNumber: row.tracking_number,
    trackingUrl: row.tracking_url,
    insurance: row.insurance,
    sentAt: iso(row.sent_at),
    arrivedAt: iso(row.arrived_at),
    damagedAt: iso(row.damaged_at),
    damageNote: row.damage_note,
  };
}

export async function readDelivery(env, invoiceId) {
  try {
    return serialize(await env.DB.prepare('SELECT * FROM invoice_deliveries WHERE invoice_id = ?1')
      .bind(invoiceId).first());
  } catch (error) {
    if (missingTable(error)) return null;
    throw error;
  }
}

/** A tracking link is shown to the buyer as a link, so only a plain https address is kept. */
function trackingLink(value) {
  const written = text(value, 600);
  if (!written) return '';
  try {
    const url = new URL(written);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.toString();
  } catch { /* refused below */ }
  return fail('invalid_tracking_link');
}

/**
 * The studio writes how the piece travels. `onItsWay` sets or takes back the day
 * it left; taking it back also clears what followed from it.
 */
export async function saveDelivery(env, invoiceId, input) {
  const insurance = input?.insurance ?? '';
  if (!INSURANCE.has(insurance) || typeof input?.onItsWay !== 'boolean') fail('invalid_input');
  const values = [
    invoiceId, text(input.carrier, 120), text(input.trackingNumber, 120), trackingLink(input.trackingUrl),
    insurance, input.onItsWay ? 1 : 0,
  ];
  let row;
  try {
    // The second half is due before a piece leaves, so only a paid invoice can be on its way.
    row = await env.DB.prepare(`
      INSERT INTO invoice_deliveries
        (invoice_id, carrier, tracking_number, tracking_url, insurance, sent_at, updated_at)
      SELECT id, ?2, ?3, ?4, ?5, CASE WHEN ?6 = 1 THEN unixepoch() END, unixepoch()
        FROM invoices WHERE id = ?1 AND status <> 'void' AND (?6 = 0 OR status = 'paid')
      ON CONFLICT(invoice_id) DO UPDATE SET
        carrier = excluded.carrier, tracking_number = excluded.tracking_number,
        tracking_url = excluded.tracking_url, insurance = excluded.insurance,
        sent_at = CASE WHEN ?6 = 1 THEN COALESCE(sent_at, unixepoch()) END,
        arrived_at = CASE WHEN ?6 = 1 THEN arrived_at END,
        damaged_at = CASE WHEN ?6 = 1 THEN damaged_at END,
        updated_at = unixepoch()
      RETURNING *`).bind(...values).first();
  } catch (error) {
    if (missingTable(error)) fail('delivery_not_open');
    throw error;
  }
  if (!row) fail('invoice_not_paid');
  return serialize(row);
}

/**
 * Someone says the piece arrived, whole or damaged. The first arrival day stays.
 * A later note about damage is added under the first, so nothing said is lost.
 */
export async function recordArrival(env, invoiceId, { damaged, note }) {
  const written = text(note, DAMAGE_NOTE_MAX);
  if (damaged && !written) fail('damage_note_required');
  let row;
  try {
    row = await env.DB.prepare(`
      UPDATE invoice_deliveries SET
        arrived_at = COALESCE(arrived_at, unixepoch()),
        damaged_at = CASE WHEN ?2 = 1 THEN COALESCE(damaged_at, unixepoch()) ELSE damaged_at END,
        damage_note = CASE WHEN ?2 = 0 THEN damage_note
          WHEN damage_note = '' THEN ?3
          WHEN instr(damage_note, ?3) > 0 THEN damage_note
          ELSE substr(damage_note || char(10, 10) || ?3, 1, 8000) END,
        updated_at = unixepoch()
      WHERE invoice_id = ?1 AND sent_at IS NOT NULL
      RETURNING *`).bind(invoiceId, damaged ? 1 : 0, damaged ? written : '').first();
  } catch (error) {
    if (missingTable(error)) fail('delivery_not_open');
    throw error;
  }
  if (!row) fail('not_on_its_way');
  return serialize(row);
}

export function deliveryStatus(code) {
  return { delivery_not_open: 503, invoice_not_paid: 409, not_on_its_way: 409 }[code] ?? 400;
}
