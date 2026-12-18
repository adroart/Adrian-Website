/**
 * Version 2's own client for registering a piece. It speaks to the same
 * endpoints as the existing caretaker journey (components/collector/api.ts,
 * wired.tsx, gathering.ts), in the same order and with the same bodies; v2 may
 * not import the collector house, so the few calls it needs are written here.
 *
 *   POST /api/keeper/bind          prove the code, bind the signed-in caretaker
 *   PUT  /api/keeper/piece         where it lives (display location)
 *   GET/POST /api/collector/onboarding, GET/PUT /api/collector/privacy
 *                                  the gathering, in persistCollectorGathering's order
 *   POST /api/collector/links      their links, shown on the piece's page
 *   GET  /api/atlas                the real light number (claim ordinal)
 *
 * The typed code is held the way pendingBind.ts holds it: in memory, mirrored to
 * sessionStorage under the same key only across the sign-in round trip, read
 * back once and deleted, discarded after 24 hours. Never a URL, cookie or log.
 */

export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

export const PUBLIC_CODE_PATTERN = /^AR-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;
export const CODE_LENGTH = 16;

/** Strip spaces and hyphens, uppercase: exactly how the bind body is normalized. */
export function normalizeCode(raw: string): string {
  return raw.replace(/[\s-]+/g, '').toUpperCase();
}

/** What a typed cell may hold. */
export function cleanTyped(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
}

/* ---------------- the code across sign-in ---------------- */

export const PENDING_BIND_KEY = 'pendingBind:v1';
export const PENDING_BIND_TTL_MS = 24 * 60 * 60 * 1000;

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function session(): Store | null {
  try { return typeof window !== 'undefined' ? window.sessionStorage : null; } catch { return null; }
}

export function mirrorCode(publicCode: string, normalizedCode: string, store: Store | null = session(), now = Date.now()): void {
  try { store?.setItem(PENDING_BIND_KEY, JSON.stringify({ publicCode, normalizedCode, ts: now })); } catch { /* private mode */ }
}

/** Read the mirror once and delete it in the same motion. */
export function restoreCode(publicCode: string, store: Store | null = session(), now = Date.now()): string | null {
  if (!store) return null;
  let raw: string | null = null;
  try { raw = store.getItem(PENDING_BIND_KEY); store.removeItem(PENDING_BIND_KEY); } catch { return null; }
  if (!raw) return null;
  try {
    const held = JSON.parse(raw) as { publicCode?: unknown; normalizedCode?: unknown; ts?: unknown };
    if (held.publicCode !== publicCode || typeof held.normalizedCode !== 'string' || typeof held.ts !== 'number') return null;
    if (now - held.ts > PENDING_BIND_TTL_MS) return null;
    return held.normalizedCode;
  } catch {
    return null;
  }
}

export function forgetCode(store: Store | null = session()): void {
  try { store?.removeItem(PENDING_BIND_KEY); } catch { /* nothing held */ }
}

/* ---------------- the bind ---------------- */

export type BindOutcome =
  | { kind: 'bound' }
  | { kind: 'pending' }
  | { kind: 'mismatch' }
  | { kind: 'needs_verified_email' }
  | { kind: 'not_ready' }
  | { kind: 'retry' };

async function readJson(response: Response): Promise<Record<string, unknown>> {
  try {
    const body = await response.json();
    return body && typeof body === 'object' && !Array.isArray(body) ? body as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

/** Map a bind response the way api.ts bindKeeper and wired.tsx bindNow do. */
export function readBind(status: number, body: Record<string, unknown>): BindOutcome {
  const error = typeof body.error === 'string' ? body.error : '';
  if (status === 202 && body.status === 'claim_requested') return { kind: 'pending' };
  if (status >= 200 && status < 300 && body.ok === true) return { kind: 'bound' };
  if (status === 403 && error === 'code_mismatch') return { kind: 'mismatch' };
  if (status === 403 && error === 'verified_email_required') return { kind: 'needs_verified_email' };
  if (status === 409 && /^(plate_not_ready|plate_recovery_not_qualified|identity_recovery_not_qualified)$/.test(error)) return { kind: 'not_ready' };
  return { kind: 'retry' };
}

export async function bind(fetcher: Fetcher, publicCode: string, typed: string): Promise<BindOutcome> {
  if (!PUBLIC_CODE_PATTERN.test(publicCode)) return { kind: 'retry' };
  const response = await fetcher('/api/keeper/bind', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ publicCode, ownershipCode: normalizeCode(typed) }),
  }).catch(() => null);
  if (!response) return { kind: 'retry' };
  return readBind(response.status, await readJson(response));
}

/* ---------------- the piece, once held ---------------- */

export async function keeperPieceId(fetcher: Fetcher, publicCode: string): Promise<string | null> {
  const response = await fetcher(`/api/keeper/piece?${new URLSearchParams({ publicCode })}`, { headers: { Accept: 'application/json' } }).catch(() => null);
  if (!response?.ok) return null;
  const body = await readJson(response);
  return body.byYou === true && typeof body.keeperPieceId === 'string' ? body.keeperPieceId : null;
}

/* ---------------- the gathering ---------------- */

export type BirthPlace = { label: string; lat: number; lng: number; tzId: string };
export type Birth = { date: string; time: string; place: BirthPlace };

/** dd / mm / yyyy (or yyyy-mm-dd) to yyyy-mm-dd, as wired.tsx parseBirthDate. */
export function parseBirthDate(raw: string): string | null {
  const t = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const m = /^(\d{1,2})\s*[/.]\s*(\d{1,2})\s*[/.]\s*(\d{4})$/.exec(t);
  if (!m) return null;
  return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

/** hh : mm to HH:MM, as wired.tsx parseBirthTime. */
export function parseBirthTime(raw: string): string | null {
  const m = /^(\d{1,2})\s*[:h.]\s*(\d{2})$/.exec(raw.trim());
  if (!m) return null;
  const hours = Number(m[1]);
  if (hours > 23 || Number(m[2]) > 59) return null;
  return `${String(hours).padStart(2, '0')}:${m[2]}`;
}

/**
 * The identity choices on "Who you are", in the wire order walk.tsx uses for
 * its lamps 2 to 6. All off until ticked. What they place shines with no name
 * by default (lamp 0, shareIntention), and the light on the map is the
 * placement tick on "Where it lives" (lamp 1, shareCity).
 */
export type Shows = {
  shareIntention: boolean;
  shareCity: boolean;
  shareName: boolean;
  shareFace: boolean;
  shareDerivedChart: boolean;
  shareBusiness: boolean;
  shareMission: boolean;
};

export const SHOWS_DEFAULT: Shows = Object.freeze({
  shareIntention: true,
  shareCity: false,
  shareName: false,
  shareFace: false,
  shareDerivedChart: false,
  shareBusiness: false,
  shareMission: false,
}) as Shows;

export type GatherOutcome = { kind: 'saved' } | { kind: 'failed'; stage: 'lives' | 'birth' | 'privacy' };

/**
 * Save the gathering in persistCollectorGathering's order: where it lives,
 * read the profile and privacy, save the birth if given and changed, then the
 * privacy choices. Without a birth profile the sharing choices stay closed,
 * as the server requires (adult status), exactly as the existing journey does.
 */
export async function saveGathering(fetcher: Fetcher, input: {
  publicCode: string;
  keeperPieceId: string;
  city: string;
  birth: Birth | null;
  shows: Shows;
}): Promise<GatherOutcome> {
  const json = { 'Content-Type': 'application/json', Accept: 'application/json' };
  const lives = await fetcher('/api/keeper/piece', {
    method: 'PUT', headers: json, body: JSON.stringify({ publicCode: input.publicCode, currentDisplayLocation: input.city }),
  }).catch(() => null);
  if (!lives?.ok) return { kind: 'failed', stage: 'lives' };

  const profileRes = await fetcher('/api/collector/onboarding', { headers: { Accept: 'application/json' } }).catch(() => null);
  if (!profileRes?.ok) return { kind: 'failed', stage: 'birth' };
  const profile = await readJson(profileRes);
  if (!['missing', 'skipped', 'current'].includes(String(profile.status))) return { kind: 'failed', stage: 'birth' };

  let hasBirth = profile.status === 'current';
  const kept = profile.inputs as Birth | undefined;
  const same = Boolean(kept && input.birth && kept.date === input.birth.date && kept.time === input.birth.time
    && kept.place?.label === input.birth.place.label && kept.place?.lat === input.birth.place.lat
    && kept.place?.lng === input.birth.place.lng && kept.place?.tzId === input.birth.place.tzId);
  // A retry must not create another birth revision (gathering.ts sameBirth).
  if (input.birth && !(profile.status === 'current' && same)) {
    const saved = await fetcher('/api/collector/onboarding', {
      method: 'POST', headers: json, body: JSON.stringify({ action: 'save', inputs: input.birth }),
    }).catch(() => null);
    if (!saved || saved.status !== 200) return { kind: 'failed', stage: 'birth' };
    const after = await readJson(saved);
    if (after.status !== 'current') return { kind: 'failed', stage: 'birth' };
    hasBirth = true;
  }

  // Cities: the server keeps a curated list; the placement names one of them.
  let cityId: string | null = null;
  const placing = hasBirth && input.shows.shareCity;
  if (placing) {
    const res = await fetcher('/api/collector/privacy?view=cities', { headers: { Accept: 'application/json' } }).catch(() => null);
    const cities = res?.ok ? (await readJson(res)).cities : null;
    const wanted = input.city.trim().toLowerCase();
    const hit = Array.isArray(cities)
      ? (cities as Array<{ id?: unknown; label?: unknown }>).find((c) => typeof c.label === 'string' && c.label.toLowerCase().includes(wanted))
      : undefined;
    cityId = hit && typeof hit.id === 'string' ? hit.id : null;
  }
  const open = hasBirth;
  const privacy = {
    person: {
      shareIntention: open && input.shows.shareIntention,
      shareName: open && input.shows.shareName,
      shareFace: open && input.shows.shareFace,
      shareDerivedChart: open && input.shows.shareDerivedChart,
      shareBusiness: open && input.shows.shareBusiness,
      shareMission: open && input.shows.shareMission,
    },
    piece: { keeperPieceId: input.keeperPieceId, shareCity: Boolean(placing && cityId), cityId: placing ? cityId : null },
  };
  const saved = await fetcher('/api/collector/privacy', { method: 'PUT', headers: json, body: JSON.stringify(privacy) }).catch(() => null);
  if (!saved?.ok) return { kind: 'failed', stage: 'privacy' };
  return { kind: 'saved' };
}

/**
 * Their links, shown on the piece's page ("Everything you add here shows on
 * the piece's page"). Quiet if the links table is not ready: registration
 * never waits on it.
 */
export async function saveLinks(fetcher: Fetcher, links: Array<{ url: string; kind?: string }>): Promise<void> {
  const clean = links.filter((l) => l.url.trim());
  if (!clean.length) return;
  await fetcher('/api/collector/links', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ links: clean.map((l) => ({ url: l.url.trim(), ...(l.kind ? { kind: l.kind } : {}) })), shareLinks: true }),
  }).catch(() => null);
}

/** The real light number for a public code, from the public Atlas feed. */
export async function lightNumber(fetcher: Fetcher, publicCode: string): Promise<number | null> {
  const response = await fetcher('/api/atlas', { headers: { Accept: 'application/json' } }).catch(() => null);
  if (!response?.ok) return null;
  const body = await readJson(response);
  const state = body.state && typeof body.state === 'object' ? body.state as { lights?: unknown } : {};
  for (const light of Array.isArray(state.lights) ? state.lights : []) {
    const identity = light && typeof light === 'object' ? (light as { identity?: unknown }).identity : null;
    for (const row of Array.isArray(identity) ? identity : []) {
      const r = row as { publicCode?: unknown; ordinal?: unknown };
      if (r.publicCode === publicCode && typeof r.ordinal === 'number' && Number.isSafeInteger(r.ordinal) && r.ordinal > 0) return r.ordinal;
    }
  }
  return null;
}
