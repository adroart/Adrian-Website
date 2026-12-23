/** Short links (migration 066): the codes engraved in wood, and where each one leads. */

export const SHORT_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const SHORT_CODE = /^[A-HJ-NP-Z2-9]{4}$/;

// An engraved code may only lead to Adrian's own two sites.
const OWN_HOSTS = new Set(['adrianrasmussen.com', 'www.adrianrasmussen.com', 'mandalacodes.com', 'www.mandalacodes.com']);

/** A path on this site, or a full address on one of Adrian's two sites. Null when it is neither. */
export function cleanDestination(value) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text || text.length > 300 || /[\s\\]/.test(text)) return null;
  let url;
  try { url = new URL(text, 'https://adrianrasmussen.com'); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !OWN_HOSTS.has(url.hostname)) return null;
  const path = `${url.pathname}${url.search}${url.hash}`;
  const here = url.hostname.endsWith('adrianrasmussen.com');
  // A short link that leads to a short link could go round for ever.
  if (here && /^\/q(\/|$)/i.test(url.pathname)) return null;
  if (text.startsWith('/')) return here ? path : null;
  if (!/^https:\/\//i.test(text)) return null;
  return here ? path : `https://${url.hostname}${path}`;
}

export function randomShortCode(source = crypto) {
  // 256 is a whole number of 32s, so every letter is equally likely.
  return Array.from(source.getRandomValues(new Uint8Array(4)), (b) => SHORT_CODE_ALPHABET[b % 32]).join('');
}
