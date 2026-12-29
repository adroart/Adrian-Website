/**
 * What every registry email about a held piece shares: the artwork's own name
 * instead of its catalogue number, a link that opens that exact piece, and one
 * soft Resend call. A failed email never undoes what the registry recorded.
 */
import { resolveArtwork } from './artworkCatalog.js';

export const REGISTRY_CONTACT = 'hello@adrianrasmussen.com';

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

/** The artwork's name as people know it. The catalogue number is only a fallback. */
export async function pieceTitle(env, pieceId) {
  try {
    const title = (await resolveArtwork(env, pieceId))?.title || pieceId;
    // The catalogue ends the Universal Language names with their number.
    return title.replace(/\s+-\s*\d+$/, '');
  } catch {
    return pieceId;
  }
}

/** The piece's own page. `answer` opens the question a keeper has to answer. */
export function pieceLink(env, { pieceId, publicCode, answer = false }) {
  const origin = env?.PUBLIC_SITE_URL || 'https://adrianrasmussen.com';
  return `${origin}/works/${encodeURIComponent(pieceId)}?instance=${encodeURIComponent(publicCode)}${answer ? '&answer=1' : ''}`;
}

/** True only when Resend accepted the message. Never throws. */
export async function sendRegistryEmail(env, { to, subject, html, text, replyTo, idempotencyKey, headers }) {
  if (!env?.RESEND_API_KEY || typeof to !== 'string' || !to.trim()) return false;
  const fromEmail = env.RESEND_FROM_EMAIL || 'noreply@adrianrasmussen.com';
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: JSON.stringify({
        from: `Adrian Rasmussen Art <${fromEmail}>`,
        to: [to.trim()],
        subject,
        html,
        ...(text ? { text } : {}),
        ...(replyTo ? { reply_to: replyTo } : {}),
        ...(headers ? { headers } : {}),
      }),
    });
    return response.ok;
  } catch (error) {
    console.error('[registryMail] email send failed:', error?.message);
    return false;
  }
}

/** One quiet letter: a heading, plain paragraphs, and at most one link. */
export function registryLetter({ heading, paragraphs, link, linkLabel }) {
  return `
<div style="font-family:Georgia,serif;max-width:600px;margin:0 auto;color:#3d3024">
  <h2 style="font-size:22px;font-weight:400;margin-bottom:24px">${escapeHtml(heading)}</h2>
  ${paragraphs.map((text) => `<p style="line-height:1.7">${escapeHtml(text)}</p>`).join('\n  ')}
  ${link ? `<p style="line-height:1.7"><a href="${escapeHtml(link)}">${escapeHtml(linkLabel)}</a></p>` : ''}
</div>`.trim();
}

/** Tells the new keeper that the piece is now theirs. */
export async function sendNewKeeperNotice(env, { to, pieceId, publicCode, transferIntentId }) {
  const title = await pieceTitle(env, pieceId);
  return sendRegistryEmail(env, {
    to,
    subject: `${title} is with you now`,
    html: registryLetter({
      heading: `${title} is with you now`,
      paragraphs: ['You are its keeper. Everything placed in it before you stays with it, and its story continues with you.'],
      link: pieceLink(env, { pieceId, publicCode }),
      linkLabel: 'Open the piece',
    }),
    idempotencyKey: `custody-moved:${transferIntentId}:to`,
  });
}

/** Tells the previous keeper that the code on the piece itself has moved it. */
export async function sendCodeMovedNotice(env, { to, pieceId, publicCode, transferIntentId }) {
  const title = await pieceTitle(env, pieceId);
  return sendRegistryEmail(env, {
    to,
    subject: `${title} has a new keeper`,
    html: registryLetter({
      heading: `${title} has a new keeper`,
      paragraphs: [
        `Someone holding ${title} entered the code written on the piece itself, and it now rests with them.`,
        `If this is not right, write to ${REGISTRY_CONTACT} and Adrian will look at it himself.`,
      ],
      link: pieceLink(env, { pieceId, publicCode }),
      linkLabel: 'Open the piece',
    }),
    idempotencyKey: `custody-moved:${transferIntentId}:from`,
  });
}

/** Tells the previous keeper that Adrian moved the piece by hand. */
export async function sendArtistMovedNotice(env, { to, pieceId, transferIntentId }) {
  const title = await pieceTitle(env, pieceId);
  return sendRegistryEmail(env, {
    to,
    subject: `${title} has a new keeper`,
    html: registryLetter({
      heading: `${title} has a new keeper`,
      paragraphs: [
        `Adrian has moved ${title} to its new keeper. What you shared in it stays with it.`,
        `If this is not right, write to ${REGISTRY_CONTACT} and Adrian will look at it himself.`,
      ],
    }),
    idempotencyKey: `custody-moved:${transferIntentId}:from`,
  });
}
