/**
 * The studio's letter (canon/why/totality.md 8.3, ticket G2).
 *
 * One press in the studio makes an invitation and sends this letter with the
 * personal link (ticket G1). The link carries the invitation's secret in the
 * fragment, the part of an address a browser never sends to a server or writes
 * to an access log. The piece page reads it and clears it at once
 * (components/collector/invitationLink.ts).
 *
 * The secret is never stored: it exists only in the request that made the
 * invitation, and in the email. This module records only whether the letter
 * went out (migration 057, artwork_invitation_letters). Accepted or lapsed is
 * read from the invitation itself. No reminders are ever sent: his own spec
 * sets aside "Automated reminders or pressure to register".
 *
 * THE WORDING IS A PLACEHOLDER. The body is the scaffold Adrian ratified for
 * Mandala Codes in July 2026, which he said he would expand himself. When he
 * writes his letter, replace LETTER and bump LETTER_VERSION; past sends keep
 * the version they went out with.
 */

import { resolveArtwork } from './artworkCatalog.js';

export const LETTER_VERSION = 'scaffold-2026-07';

/** Every line is Adrian's to rewrite. `{title}` is the piece's catalogue title. */
export const LETTER = Object.freeze({
  placeholder: true,
  subject: 'An invitation from Adrian',
  eyebrow: 'AN INVITATION FROM ADRIAN',
  heading: '{title} is waiting',
  paragraphs: Object.freeze([
    'Years ago one of my works came to rest with you.',
    'I am connecting every piece I have ever made into one living artwork: a world map where each piece holds the dream of the person who keeps it.',
    'Your piece already belongs to it. This is an invitation to take your place. Claim your piece, write the dream you want it to carry, and watch it become a light among the others. It takes a few minutes, and what you write stays with the piece through every hand it ever passes to.',
  ]),
  button: 'Open the invitation',
  signature: 'Adrian',
  fallback: 'If the button does not open, copy this address into your browser:',
  privacy: 'This invitation is for you alone and for this one piece. It opens once.',
});

function coded(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function html(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

/** The site address letters point at. Never a preview host for a production letter. */
/**
 * A preview or development host: a Pages preview (*.pages.dev), the v2. and
 * dev. hosts, or a local machine. A letter made there must never send a real
 * caretaker to the live site, nor reach anyone who is not on the test list.
 */
export function isPreviewOrigin(origin) {
  let host;
  try { host = new URL(origin).hostname.toLowerCase(); } catch { return false; }
  return host.endsWith('.pages.dev') || host.startsWith('v2.') || host.startsWith('dev.')
    || host === 'localhost' || host === '127.0.0.1';
}

/** Addresses a preview may write to: LETTER_TEST_RECIPIENTS, comma separated. */
export function previewRecipients(env) {
  const raw = typeof env?.LETTER_TEST_RECIPIENTS === 'string' ? env.LETTER_TEST_RECIPIENTS : '';
  return new Set(raw.split(',').map((a) => a.trim().toLowerCase()).filter(Boolean));
}

export function letterOrigin(env, requestOrigin = null) {
  // On a preview the link points back at that preview, never the live site.
  if (requestOrigin && isPreviewOrigin(requestOrigin)) return new URL(requestOrigin).origin;
  const raw = typeof env?.PUBLIC_SITE_URL === 'string' ? env.PUBLIC_SITE_URL.trim() : '';
  if (/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(raw.replace(/\/+$/, ''))) return raw.replace(/\/+$/, '');
  return 'https://adrianrasmussen.com';
}

/**
 * The personal link. The piece page at /works/{pieceId}?instance={publicCode}
 * is where the collector arrival already lives; the secret rides after the #.
 */
export function personalInvitationLink(origin, { pieceId, publicCode }, token) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{16,512}$/.test(token)) throw coded('invalid_invitation_proof');
  return `${origin}/works/${encodeURIComponent(pieceId)}?instance=${encodeURIComponent(publicCode)}#invitation=${token}`;
}

/** Renders the letter. Pure, so the wording and its escaping are tested directly. */
export function renderInvitationLetter({ title, link }) {
  const fill = (text) => text.replaceAll('{title}', title);
  const heading = fill(LETTER.heading);
  const paragraphs = LETTER.paragraphs.map(fill);
  const text = [
    LETTER.eyebrow,
    '',
    heading,
    '',
    ...paragraphs.flatMap((p) => [p, '']),
    LETTER.signature,
    '',
    `${LETTER.button}: ${link}`,
    '',
    LETTER.privacy,
  ].join('\n');
  const body = `<!doctype html><html><body style="margin:0;background:#1a120c;color:#efe3cf;font-family:Georgia,serif">
<div style="max-width:520px;margin:0 auto;padding:48px 28px">
<p style="font:11px/1.4 Helvetica,Arial,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#c9b089;margin:0">${html(LETTER.eyebrow)}</p>
<h1 style="font-weight:300;font-size:30px;line-height:1.15;margin:20px 0 0">${html(heading)}</h1>
${paragraphs.map((p) => `<p style="font-size:16px;line-height:1.7;margin:22px 0 0">${html(p)}</p>`).join('\n')}
<p style="font-size:16px;line-height:1.7;margin:22px 0 0">${html(LETTER.signature)}</p>
<p style="margin:34px 0 0"><a href="${html(link)}" style="display:inline-block;padding:14px 22px;border:1px solid #b08a52;background:#b08a52;color:#1a120c;font:12px/1 Helvetica,Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;text-decoration:none">${html(LETTER.button)}</a></p>
<p style="font:12px/1.6 Helvetica,Arial,sans-serif;color:#c9b089;margin:30px 0 0">${html(LETTER.fallback)}<br><span style="word-break:break-all">${html(link)}</span></p>
<p style="font:12px/1.6 Helvetica,Arial,sans-serif;color:#c9b089;margin:14px 0 0">${html(LETTER.privacy)}</p>
</div></body></html>`;
  return { subject: fill(LETTER.subject), text, html: body };
}

async function invitationPiece(env, invitationId) {
  const row = await env.DB.prepare(
    `SELECT invitation.id, invitation.intended_recipient_email, invitation.expires_at,
            invitation.revoked_at, piece.piece_id, piece.public_code
       FROM artwork_invitations invitation
       JOIN keeper_pieces piece ON piece.id = invitation.keeper_piece_id
      WHERE invitation.id = ?1`,
  ).bind(invitationId).first();
  if (!row) throw coded('invitation_not_found');
  return row;
}

/**
 * The personal link for an invitation made in this request, for the studio
 * screen to show once beside the raw token (so Adrian can pass it on himself
 * when he writes from his own email).
 */
export async function invitationLinkFor(env, invitationId, token, requestOrigin = null) {
  const row = await invitationPiece(env, invitationId);
  return personalInvitationLink(letterOrigin(env, requestOrigin), { pieceId: row.piece_id, publicCode: row.public_code }, token);
}

/**
 * Sends the letter for an invitation made in the same request, with the token
 * that request alone knows. Never throws for a delivery failure: the invitation
 * stands either way and the studio shows the delivery state. Returns
 * { deliveryStatus, sentAt }.
 */
export async function sendInvitationLetter(env, {
  invitationId,
  token,
  createdBy,
  now = new Date().toISOString(),
  fetcher = fetch,
  requestOrigin = null,
}) {
  if (!env?.DB) throw coded('db_not_configured');
  const row = await invitationPiece(env, invitationId);
  if (row.revoked_at || Date.parse(row.expires_at) <= Date.parse(now)) throw coded('invitation_unavailable');
  const existing = await env.DB.prepare(
    'SELECT delivery_status FROM artwork_invitation_letters WHERE invitation_id = ?1',
  ).bind(invitationId).first();
  if (existing) throw coded('letter_already_sent');

  const artwork = await resolveArtwork(env, row.piece_id).catch(() => null);
  const title = artwork?.title || row.piece_id;
  const link = personalInvitationLink(letterOrigin(env, requestOrigin), { pieceId: row.piece_id, publicCode: row.public_code }, token);
  const letter = renderInvitationLetter({ title, link });

  let status = 'not_configured';
  let error = null;
  let providerId = null;
  // A preview writes only to the test list; anyone else's letter is held.
  const held = Boolean(requestOrigin && isPreviewOrigin(requestOrigin))
    && !previewRecipients(env).has(String(row.intended_recipient_email).toLowerCase());
  if (held) error = 'preview_recipient_held';
  if (env.RESEND_API_KEY && !held) {
    try {
      const response = await fetcher('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `invitation-letter:${invitationId}`,
        },
        body: JSON.stringify({
          from: `Adrian Rasmussen <${env.RESEND_FROM_EMAIL || 'noreply@adrianrasmussen.com'}>`,
          ...(env.ARTIST_REPLY_TO_EMAIL ? { reply_to: env.ARTIST_REPLY_TO_EMAIL } : {}),
          to: [row.intended_recipient_email],
          subject: letter.subject,
          html: letter.html,
          text: letter.text,
        }),
      });
      if (response.ok) {
        status = 'sent';
        const body = await response.json().catch(() => null);
        providerId = typeof body?.id === 'string' ? body.id.slice(0, 200) : null;
      } else {
        status = 'failed';
        error = `provider_${response.status}`;
      }
    } catch (failure) {
      status = 'failed';
      // Never the link: a provider error message could echo the request.
      error = String(failure?.name || 'provider_failed').slice(0, 100);
    }
  }
  await env.DB.prepare(
    `INSERT INTO artwork_invitation_letters
       (invitation_id, letter_version, delivery_status, delivery_attempts, delivery_error,
        provider_message_id, created_by_user_id, created_at, sent_at)
     VALUES (?1, ?2, ?3, 1, ?4, ?5, ?6, ?7, ?8)`,
  ).bind(invitationId, LETTER_VERSION, status, error, providerId, createdBy, now,
    status === 'sent' ? now : null).run();
  return { deliveryStatus: status, sentAt: status === 'sent' ? now : null, ...(held ? { held: true } : {}) };
}

/**
 * The letter's state beside each invitation, for the studio: sent, accepted
 * or lapsed. Accepted and lapsed come from the invitation's own status.
 */
export async function letterStates(env) {
  const { results = [] } = await env.DB.prepare(
    `SELECT invitation_id, letter_version, delivery_status, delivery_error, sent_at, created_at
       FROM artwork_invitation_letters`,
  ).all();
  return new Map(results.map((row) => [row.invitation_id, {
    letterVersion: row.letter_version,
    deliveryStatus: row.delivery_status,
    deliveryError: row.delivery_error,
    sentAt: row.sent_at,
  }]));
}

/** What the studio shows for one invitation's letter. */
export function letterStage(invitationStatus, letter) {
  if (!letter) return 'no_letter';
  if (invitationStatus === 'used') return 'accepted';
  if (invitationStatus === 'expired' || invitationStatus === 'revoked') return 'lapsed';
  if (letter.deliveryStatus === 'sent') return 'sent';
  return letter.deliveryStatus === 'failed' ? 'not_delivered' : 'not_sent';
}
