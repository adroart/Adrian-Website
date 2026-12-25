/**
 * The personal link (canon/why/totality.md 8.5, ticket G1).
 *
 * The studio's letter links to /works/{id}?instance={code}#invitation={secret}.
 * The secret rides after the #, the part of an address a browser never sends
 * to a server or writes to an access log. It is taken out of the address bar
 * at the first moment the app runs (index.tsx), before any route, analytics or
 * share button can read it, and held here in memory only: never storage, never
 * a cookie, never a URL again. Leaving the page or reloading it drops it, and
 * pasting the invitation stays as the fallback.
 */

const KEY = 'invitation';
const TOKEN = /^[A-Za-z0-9_-]{16,512}$/;

let held: { token: string; path: string } | null = null;

type LocationLike = Pick<Location, 'hash' | 'pathname' | 'search'>;
type HistoryLike = Pick<History, 'replaceState' | 'state'>;

/**
 * Reads #invitation=... from the address and clears the fragment at once,
 * whether or not the secret is well formed. Returns true when one was held.
 */
export function captureInvitationFragment(
  location: LocationLike | undefined = typeof window === 'undefined' ? undefined : window.location,
  history: HistoryLike | undefined = typeof window === 'undefined' ? undefined : window.history,
): boolean {
  if (!location || !location.hash || location.hash.length < 2) return false;
  const params = new URLSearchParams(location.hash.slice(1));
  if (!params.has(KEY)) return false;
  const token = params.get(KEY) ?? '';
  params.delete(KEY);
  const rest = params.toString();
  try {
    history?.replaceState(history.state, '', `${location.pathname}${location.search}${rest ? `#${rest}` : ''}`);
  } catch { /* a refused replaceState must never stop the page */ }
  if (!TOKEN.test(token)) return false;
  held = { token, path: location.pathname };
  return true;
}

/** The held secret, only on the page it arrived on. */
export function heldInvitation(pathname: string | undefined = typeof window === 'undefined' ? undefined : window.location.pathname): string | null {
  if (!held || (pathname !== undefined && pathname !== held.path)) return null;
  return held.token;
}

/** Forget it: after it is answered, declined, or the visitor leaves the letter. */
export function releaseInvitation(): void {
  held = null;
  accepted = null;
}

/* Accept was pressed while signed out. Signing in reopens the letter, which then
   accepts by itself, so nobody is asked for the same yes twice. Memory only. */
let accepted: string | null = null;

export function rememberAccept(token: string): void {
  accepted = token;
}

/** Signing in was closed without finishing: the letter waits to be accepted again. */
export function forgetAccept(): void {
  accepted = null;
}

/** True once, for the letter that was accepted before signing in. */
export function takeAccept(token: string): boolean {
  const same = accepted === token;
  accepted = null;
  return same;
}
