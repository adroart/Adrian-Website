/**
 * The invitation as a link.
 *
 * The link is `<origin>/qr/<plate public code>#invitation=<token>`. The token
 * rides only in the URL fragment, which a browser never sends to a server, and
 * the page removes it from the address bar the moment it loads. It is kept for
 * the tab in sessionStorage under a key that names the piece, so it survives the
 * sign-in round trip and is gone when the tab closes.
 */

/** A token the server issues: 32 random bytes as unpadded base64url. */
export const INVITATION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

const FRAGMENT_KEY = 'invitation';
const STORAGE_PREFIX = 'collector.invitation.';

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function isInvitationToken(value: unknown): value is string {
  return typeof value === 'string' && INVITATION_TOKEN_PATTERN.test(value);
}

/** True when the fragment names an invitation at all, valid or not. */
export function fragmentCarriesInvitation(hash: string): boolean {
  const body = hash.startsWith('#') ? hash.slice(1) : hash;
  return new URLSearchParams(body).has(FRAGMENT_KEY);
}

/** The token in a fragment such as `#invitation=<token>`, or null if absent or malformed. */
export function parseInvitationFragment(hash: string): string | null {
  const body = hash.startsWith('#') ? hash.slice(1) : hash;
  const values = new URLSearchParams(body).getAll(FRAGMENT_KEY);
  return values.length === 1 && isInvitationToken(values[0]) ? values[0] : null;
}

/** The ready link for a collector, or null when the piece has no plate code yet. */
export function buildInvitationLink(
  origin: string,
  publicCode: string | null | undefined,
  token: string,
): string | null {
  if (!publicCode || !/^AR-[A-Z0-9]{8}$/.test(publicCode) || !isInvitationToken(token)) return null;
  return `${origin.replace(/\/+$/, '')}/qr/${publicCode}#${FRAGMENT_KEY}=${token}`;
}

export function invitationStorageKey(publicCode: string): string {
  return `${STORAGE_PREFIX}${publicCode}`;
}

function safeStorage(): StorageLike | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

export function storeInvitationToken(
  publicCode: string,
  token: string,
  storage: StorageLike | null = safeStorage(),
): boolean {
  if (!storage || !publicCode || !isInvitationToken(token)) return false;
  try {
    storage.setItem(invitationStorageKey(publicCode), token);
    return true;
  } catch {
    return false;
  }
}

export function readInvitationToken(
  publicCode: string,
  storage: StorageLike | null = safeStorage(),
): string | null {
  if (!storage || !publicCode) return null;
  try {
    const value = storage.getItem(invitationStorageKey(publicCode));
    return isInvitationToken(value) ? value : null;
  } catch {
    return null;
  }
}

export function clearInvitationToken(
  publicCode: string,
  storage: StorageLike | null = safeStorage(),
): void {
  if (!storage || !publicCode) return;
  try {
    storage.removeItem(invitationStorageKey(publicCode));
  } catch { /* nothing stored, nothing to clear */ }
}

type LocationLike = { hash: string; search: string; pathname: string };
type HistoryLike = { replaceState: (state: unknown, unused: string, url?: string | null) => void; state?: unknown };

/**
 * Run once, first thing on load. If the fragment names an invitation, take the
 * whole fragment off the address bar at once, and (when `keep` and the page
 * names exactly one piece by `?instance=`) keep a well-formed token for this
 * tab. Returns the token kept, or null.
 */
export function captureInvitationFromAddressBar(
  location: LocationLike,
  history: HistoryLike,
  { keep = true, storage = safeStorage() }: { keep?: boolean; storage?: StorageLike | null } = {},
): string | null {
  if (!fragmentCarriesInvitation(location.hash)) return null;
  const token = parseInvitationFragment(location.hash);
  history.replaceState(history.state ?? null, '', `${location.pathname}${location.search}`);
  if (!keep || !token) return null;
  const codes = new URLSearchParams(location.search).getAll('instance');
  if (codes.length !== 1 || !/^AR-[A-Z0-9]{8}$/.test(codes[0])) return null;
  return storeInvitationToken(codes[0], token, storage) ? token : null;
}
