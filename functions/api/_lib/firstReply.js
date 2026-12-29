/**
 * The first reply to someone who asks to buy a piece, or for a commission (canon W21). The words are
 * Adrian's settled ones, kept in todo/plans/first-reply.md; change them there
 * first. It goes out only after his own copy has, and never throws: a failed
 * reply must never fail the request itself.
 *
 * Anyone can type anyone's address into the form, so the letter carries nothing
 * a stranger wrote except a plain name, and one address gets three a day at most.
 */
import { isPreviewOrigin, previewRecipients } from './invitationLetter.js';
import { escapeHtml, pieceTitle, REGISTRY_CONTACT, sendRegistryEmail } from './registryMail.js';
import { mayWriteTo } from './signInLimits.js';

const LETTERS_A_DAY = 3;

/** The name as typed, or nothing when it is not plainly a name (a link, an address, a paragraph). */
export function plainName(value) {
  const name = String(value ?? '').trim().replace(/ +/g, ' ');
  return name.length <= 60 && /^[\p{L}\p{M}'’. ,-]+$/u.test(name) && !/\.\p{L}{2,}/u.test(name) ? name : '';
}

/** With a title it answers someone asking about that piece; without one, a commission. */
export function firstReply({ name, title = '' }) {
  const known = plainName(name);
  const about = title ? [
    `Thank you for asking about ${title}. Your note has reached me, and I read each one myself.`,
    "I'll write back within a few days to tell you if it is available, what it costs, and how it would travel to you. Nothing is reserved or owed until we have both said yes.",
    'If you like, tell me where you imagine it living.',
  ] : [
    'Your note has reached me, and I read each one myself.',
    "I'll be in touch within a few days. If the project feels like a fit, we'll schedule a call to talk it through.",
  ];
  const paragraphs = [known ? `Hello ${known},` : 'Hello,', ...about, 'Adrian'];
  return {
    subject: title ? `About ${title}` : 'Your note has reached me',
    text: paragraphs.join('\n\n'),
    html: `<div style="font-family:Georgia,serif;max-width:600px;color:#3d3024">
  ${paragraphs.map((line) => `<p style="font-size:16px;line-height:1.7">${escapeHtml(line)}</p>`).join('\n  ')}
</div>`,
  };
}

/** True only when the letter was accepted for sending. No `pieceId` means a commission. */
export async function sendFirstReply(env, { to, name, pieceId = null, origin }) {
  try {
    if (isPreviewOrigin(origin) && !previewRecipients(env).has(to.toLowerCase())) return false;
    if (!await mayWriteTo(env, 'first-reply', to, LETTERS_A_DAY)) return false;
    const letter = firstReply({ name, title: pieceId ? await pieceTitle(env, pieceId) : '' });
    return await sendRegistryEmail(env, { to, ...letter, replyTo: REGISTRY_CONTACT });
  } catch (error) {
    console.error('[firstReply] not sent:', error?.message);
    return false;
  }
}
