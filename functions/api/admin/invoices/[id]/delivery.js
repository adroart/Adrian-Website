import { jsonResponse, requireAdmin, requireDb } from '../../../_lib/admin.js';
import { deliveryStatus, readDelivery, recordArrival, saveDelivery } from '../../../_lib/invoiceDelivery.js';

/**
 * How a paid piece travels to its buyer.
 *   GET                                                        what is written now
 *   POST { carrier, trackingNumber, trackingUrl, insurance, onItsWay }
 *   POST { arrived: true }                                     the studio heard it arrived
 */
export async function onRequest({ request, env, params }) {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;
  const missingDb = requireDb(env);
  if (missingDb) return missingDb;

  const id = Number(params.id);
  if (!Number.isInteger(id) || id < 1) return jsonResponse({ ok: false, error: 'invalid_id' }, 400);
  if (request.method === 'GET') return jsonResponse({ ok: true, delivery: await readDelivery(env, id) });
  if (request.method !== 'POST') return jsonResponse({ ok: false, error: 'method_not_allowed' }, 405);

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  }
  try {
    const delivery = body?.arrived === true
      ? await recordArrival(env, id, { damaged: false })
      : await saveDelivery(env, id, body);
    return jsonResponse({ ok: true, delivery });
  } catch (error) {
    if (!error?.code) throw error;
    return jsonResponse({ ok: false, error: error.code }, deliveryStatus(error.code));
  }
}
