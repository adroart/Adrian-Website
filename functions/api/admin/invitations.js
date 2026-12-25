import {
  jsonResponse,
  requireDb,
  requireRegistryUnlock,
} from '../_lib/admin.js';
import {
  createArtworkInvitation,
  listArtworkInvitations,
  readInvitationPlateCode,
  revokeArtworkInvitation,
} from '../_lib/artworkInvitations.js';
import { isLegacy, markLegacy } from '../_lib/legacyPieces.js';
import { invitationLinkFor, letterStage, letterStates, sendInvitationLetter } from '../_lib/invitationLetter.js';

/** The letter table arrives with migration 057; before it is applied the list still works. */
async function safeLetterStates(env) {
  try {
    return await letterStates(env);
  } catch {
    return new Map();
  }
}

function exactKeys(value, keys) {
  return value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).sort().join('\0') === [...keys].sort().join('\0');
}

function statusFor(code) {
  if ([
    'invalid_invitation', 'invalid_recipient_email', 'invalid_expiry',
    'idempotency_key_required', 'invalid_created_at', 'invalid_revoked_at',
  ].includes(code)) return 400;
  if (['piece_not_found', 'invitation_not_found'].includes(code)) return 404;
  if ([
    'piece_not_registered', 'piece_already_held', 'invitation_already_created',
    'invitation_used', 'invitation_expired', 'invitation_revoked',
    'invitation_unavailable', 'open_invitation_exists',
  ].includes(code)) return 409;
  return 500;
}

async function requestBody(request) {
  try {
    return { value: await request.json() };
  } catch {
    return { error: jsonResponse({ ok: false, error: 'invalid_json' }, 400) };
  }
}

export async function onRequest({ request, env }) {
  if (!['GET', 'POST', 'DELETE'].includes(request.method)) {
    return jsonResponse(
      { ok: false, error: 'method_not_allowed' },
      405,
      { Allow: 'GET, POST, DELETE' },
    );
  }
  const authorization = await requireRegistryUnlock(request, env);
  if (authorization instanceof Response) return authorization;
  const missingDb = requireDb(env);
  if (missingDb) return missingDb;

  try {
    if (request.method === 'GET') {
      const [invitations, letters] = await Promise.all([
        listArtworkInvitations(env),
        safeLetterStates(env),
      ]);
      return jsonResponse({
        ok: true,
        invitations: invitations.map((invitation) => {
          const letter = letters.get(invitation.invitationId) || null;
          return { ...invitation, letter, letterStage: letterStage(invitation.status, letter) };
        }),
      });
    }

    const parsed = await requestBody(request);
    if (parsed.error) return parsed.error;
    if (request.method === 'DELETE') {
      if (!exactKeys(parsed.value, ['invitationId'])) {
        return jsonResponse({ ok: false, error: 'invalid_invitation' }, 400);
      }
      const result = await revokeArtworkInvitation(env, {
        invitationId: parsed.value.invitationId,
        revokedBy: authorization.userId,
        revokedAt: new Date().toISOString(),
      });
      return jsonResponse({ ok: true, ...result });
    }

    // sendLetter is optional: with it, the studio's letter carrying the
    // personal link goes out in this same request, the only moment the
    // invitation's secret is known (functions/api/_lib/invitationLetter.js).
    const sendLetter = parsed.value?.sendLetter;
    // legacy is optional too: true says the recipient had the piece before the
    // grid. The mark only counts before the claim, so it is made first, and no
    // invitation goes out without it (canon/rulings.md G81, G82).
    const legacy = parsed.value?.legacy;
    const body = parsed.value && typeof parsed.value === 'object' && !Array.isArray(parsed.value)
      ? Object.fromEntries(Object.entries(parsed.value).filter(([key]) => key !== 'sendLetter' && key !== 'legacy'))
      : parsed.value;
    if ((sendLetter !== undefined && typeof sendLetter !== 'boolean')
      || (legacy !== undefined && typeof legacy !== 'boolean') || !exactKeys(body, [
      'keeperPieceId', 'intendedRecipientEmail', 'expiresAt', 'idempotencyKey',
    ])) {
      return jsonResponse({ ok: false, error: 'invalid_invitation' }, 400);
    }
    parsed.value = body;
    if (legacy) {
      const id = String(body.keeperPieceId).trim();
      const piece = await env.DB.prepare('SELECT id FROM keeper_pieces WHERE id = ?1').bind(id).first();
      if (!piece) return jsonResponse({ ok: false, error: 'piece_not_found' }, 404);
      await markLegacy(env, id, 'studio');
      if (!await isLegacy(env, id)) return jsonResponse({ ok: false, error: 'legacy_not_kept' }, 409);
    }
    const result = await createArtworkInvitation(env, {
      keeperPieceId: parsed.value.keeperPieceId,
      intendedRecipientEmail: parsed.value.intendedRecipientEmail,
      expiresAt: parsed.value.expiresAt,
      idempotencyKey: parsed.value.idempotencyKey,
      createdBy: authorization.userId,
      exclusive: true,
      createdAt: new Date().toISOString(),
    });
    const publicCode = await readInvitationPlateCode(env, String(parsed.value.keeperPieceId).trim());
    const link = await invitationLinkFor(env, result.invitationId, result.token, new URL(request.url).origin).catch(() => null);
    if (!sendLetter) return jsonResponse({ ok: true, ...result, publicCode, link }, 201);
    let letter;
    try {
      letter = await sendInvitationLetter(env, {
        invitationId: result.invitationId,
        token: result.token,
        createdBy: authorization.userId,
        requestOrigin: new URL(request.url).origin,
      });
    } catch (error) {
      letter = { deliveryStatus: 'failed', error: typeof error?.code === 'string' ? error.code : 'letter_failed' };
    }
    // The token is still returned once, as before: if the letter did not go
    // out, Adrian can pass the link on himself.
    return jsonResponse({ ok: true, ...result, publicCode, link, letter }, 201);
  } catch (error) {
    const code = typeof error?.code === 'string' ? error.code : '';
    if (code) return jsonResponse({ ok: false, error: code }, statusFor(code));
    return jsonResponse({ ok: false, error: 'invitation_request_failed' }, 500);
  }
}
