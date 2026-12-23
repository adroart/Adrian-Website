/*
 * A guest's place on a piece's fire, kept on their own device (Adrian, 23
 * December 2026, G62): someone who scans the card beside a piece leaves their
 * words with no account. A random token in this browser lets them take their
 * own words down later from the same phone. The server only ever keeps a hash
 * of it, so it says nothing about who they are.
 */

const KEY = 'ar-fire-guest';

function randomToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** This device's guest token, made the first time it is needed. Null when the browser keeps nothing. */
export function guestToken(): string | null {
  try {
    const kept = localStorage.getItem(KEY);
    if (kept && /^[A-Za-z0-9_-]{24,64}$/.test(kept)) return kept;
    const made = randomToken();
    localStorage.setItem(KEY, made);
    return made;
  } catch {
    return null;
  }
}

/** An Instagram handle as typed (with or without @, or a profile link), shaped as Instagram spells it, or null if it is not one. */
export function instagramHandle(value: string): string | null | undefined {
  const handle = value.trim().toLowerCase()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//, '')
    .replace(/^@/, '')
    .replace(/[/?#].*$/, '');
  if (!handle) return null;
  return /^[a-z0-9._]{1,30}$/.test(handle) ? handle : undefined;
}
