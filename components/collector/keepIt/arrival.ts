/**
 * The two secrets that arrive after the # in an address:
 *   /qr/AR-........#K7QM9XTR2PHVN4WB   the scanned underside of a piece
 *   /keep#answer=<token>               a link sent to a backup email
 *
 * A browser never sends the part after the # to a server. index.tsx takes it
 * off the address bar before anything else runs, and it is held here in memory
 * only: never storage, never a cookie, never an address again.
 */
const UNDERSIDE = /^#[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{16}$/;
const ANSWER = /^#answer=([0-9a-f]{64})$/;

let underside: { publicCode: string; code: string } | null = null;
let answer: string | null = null;

type LocationLike = Pick<Location, 'hash' | 'pathname' | 'search'>;
type HistoryLike = Pick<History, 'replaceState' | 'state'>;

/** Run once, first thing on load. True when the address carried a secret. */
export function captureKeepArrival(location: LocationLike, history: HistoryLike): boolean {
  const isUnderside = UNDERSIDE.test(location.hash);
  const link = ANSWER.exec(location.hash);
  if (!isUnderside && !link) return false;
  try {
    history.replaceState(history.state, '', `${location.pathname}${location.search}`);
  } catch { /* a refused replaceState must never stop the page */ }
  if (link) answer = link[1];
  const publicCode = new URLSearchParams(location.search).get('instance');
  if (isUnderside && publicCode) underside = { publicCode, code: location.hash.slice(1) };
  return true;
}

/** The scanned code for this piece, handed over once. */
export function takeUnderside(publicCode: string): string | null {
  if (underside?.publicCode !== publicCode) return null;
  const { code } = underside;
  underside = null;
  return code;
}

export function heldAnswer(): string | null {
  return answer;
}
