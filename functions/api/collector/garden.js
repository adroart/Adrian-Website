/**
 * The garden of one piece, for the signed in caretaker (and any writer).
 *
 * GET  /api/collector/garden?piece=<keeperPieceId>
 * POST /api/collector/garden
 *   { action: 'place', keeperPieceId, questionKey, body, tier, idempotencyKey,
 *     ownQuestion?, heirsMayShare? }
 *   { action: 'tier', answerId, tier }
 *
 * The rules live in functions/api/_lib/collectorGarden.js.
 */
import { requireUser, jsonResponse } from '../_lib/auth.js';
import { legacyEnabled, notFound } from '../_lib/keeper.js';
import { clientErrorCode } from '../_lib/clientError.js';
import {
  getGardenState,
  placeGardenAnswer,
  setGardenAnswerTier,
} from '../_lib/collectorGarden.js';

const ACTION_FIELDS = Object.freeze({
  place: {
    required: new Set(['action', 'keeperPieceId', 'questionKey', 'body', 'tier', 'idempotencyKey']),
    optional: new Set(['ownQuestion', 'heirsMayShare']),
  },
  tier: {
    required: new Set(['action', 'answerId', 'tier']),
    optional: new Set(),
  },
});

function exactBody(body, fields) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  const keys = Object.keys(body);
  return keys.every((field) => fields.required.has(field) || fields.optional.has(field))
    && [...fields.required].every((field) => keys.includes(field));
}

export function gardenErrorStatus(code) {
  if (code === 'piece_not_held' || code === 'garden_answer_missing') return 404;
  if (code === 'idempotency_conflict' || code === 'shine_is_permanent'
    || code === 'forbidden_tier_transition') return 409;
  if (code === 'minor_publicity_forbidden' || code === 'adult_status_required') return 403;
  if (code === 'db_not_configured' || code === 'garden_unavailable') return 503;
  return 400;
}

export async function onRequest({ request, env }) {
  if (!legacyEnabled()) return notFound();
  if (request.method !== 'GET' && request.method !== 'POST') {
    return jsonResponse(
      { error: 'method_not_allowed' },
      { status: 405, headers: { Allow: 'GET, POST' } },
      request,
      env,
    );
  }
  const auth = await requireUser(request, env);
  if (auth instanceof Response) return auth;
  if (!env.DB) return jsonResponse({ error: 'db_not_configured' }, { status: 503 }, request, env);
  try {
    if (request.method === 'GET') {
      const keeperPieceId = new URL(request.url).searchParams.get('piece');
      const state = await getGardenState(env, { userId: auth.userId, keeperPieceId });
      return jsonResponse(state, { status: 200 }, request, env);
    }
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'invalid_json' }, { status: 400 }, request, env);
    }
    const fields = Object.hasOwn(ACTION_FIELDS, body?.action) ? ACTION_FIELDS[body.action] : null;
    if (!fields || !exactBody(body, fields)) {
      return jsonResponse({ error: 'invalid_input' }, { status: 400 }, request, env);
    }
    const now = new Date().toISOString();
    const state = body.action === 'place'
      ? await placeGardenAnswer(env, {
        userId: auth.userId,
        keeperPieceId: body.keeperPieceId,
        questionKey: body.questionKey,
        ...(body.ownQuestion !== undefined ? { ownQuestion: body.ownQuestion } : {}),
        body: body.body,
        tier: body.tier,
        ...(body.heirsMayShare !== undefined ? { heirsMayShare: body.heirsMayShare } : {}),
        idempotencyKey: body.idempotencyKey,
        now,
      })
      : await setGardenAnswerTier(env, {
        userId: auth.userId, answerId: body.answerId, tier: body.tier, now,
      });
    return jsonResponse(state, { status: 200 }, request, env);
  } catch (error) {
    const code = clientErrorCode(error, 'collector_garden_failed');
    return jsonResponse({ error: code }, { status: gardenErrorStatus(code) }, request, env);
  }
}
