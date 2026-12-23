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

// The second copy of the directory, outside the database, in the private registry
// backup bucket. /Q/<code> reads it when the database is down or has lost a row.
const COPY = 'short-links/current/';
const COPY_HISTORY = 'short-links/history/';

/** Keep a copy of one link. True only when both the current copy and its history were written. */
export async function backUpShortLink(bucket, { code, destination, label, savedAt }) {
  if (!bucket || !SHORT_CODE.test(code)) return false;
  const text = JSON.stringify({ schemaVersion: 1, code, destination, label, savedAt });
  const options = { httpMetadata: { contentType: 'application/json' } };
  try {
    await bucket.put(`${COPY_HISTORY}${code}/${savedAt}.json`, text, options);
    await bucket.put(`${COPY}${code}.json`, text, options);
    return true;
  } catch {
    return false;
  }
}

/** The copy of one link, or null when there is none. Throws when the bucket cannot be read. */
export async function readShortLinkCopy(bucket, code) {
  if (!bucket) return null;
  const stored = await bucket.get(`${COPY}${code}.json`);
  if (!stored) return null;
  const copy = JSON.parse(await stored.text());
  return copy?.code === code ? copy : null;
}
