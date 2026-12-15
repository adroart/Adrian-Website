/**
 * Spaces (spaces.md section 6): four halls from one modelled set, Cabinet,
 * Hall, Nave and Dark Room, and the documented built spaces.
 *
 * Adrian chooses up to twelve works and their order, and says yes or no to the
 * proposed split by size (creation list C04). Until he does, the proposed
 * twelve are split by their largest measured side: up to about 40 cm in the
 * Cabinet, above about 100 cm in the Nave, the rest in the Hall. The Dark Room
 * holds light works and opens only when at least two have their Lit
 * photographs (C35). A hall with no works is not in the switch.
 */
export const HALL_IDS = ['cabinet', 'hall', 'nave', 'dark-room'] as const;
export type HallId = (typeof HALL_IDS)[number];

export const HALL_NAMES: Record<HallId, string> = {
  cabinet: 'Cabinet',
  hall: 'Hall',
  nave: 'Nave',
  'dark-room': 'Dark Room',
};

/** What each hall is for, one line, as spaces.md gives it. */
export const HALL_LINES: Record<HallId, string> = {
  cabinet: 'Small works, up to about 40 cm. A low, close room.',
  hall: 'Works from about 40 to 100 cm. The long hall.',
  nave: 'Large works, above about 100 cm. A tall room, one work per wall.',
  'dark-room': 'Light works. The same set with the lights down. Each work is its own light.',
};

/** `/gallery` opens on the Hall. */
export const DEFAULT_HALL: HallId = 'hall';

/** The proposed size bounds, in cm. Adrian can move them (C04). */
export const CABINET_MAX_CM = 40;
export const NAVE_MIN_CM = 100;

/** The Dark Room needs this many light works with their Lit photographs. */
export const DARK_ROOM_MIN = 2;

/** The proposed works, in hanging order: the five hero pieces and seven more Universal Language works. */
export const PROPOSED_WORK_IDS = ['UL-102', 'LC-100', 'MAN-004', 'SIG-107', 'UL-100', 'UL-101', 'UL-103', 'UL-104', 'UL-105', 'UL-106', 'UL-107', 'UL-108'];

/** False until Adrian has chosen the works and the split (C04). */
export const CHOSEN_BY_ADRIAN = false;

export function isHallId(value: string | undefined): value is HallId {
  return HALL_IDS.includes(value as HallId);
}

/** Which size hall a work hangs in, by its largest side. */
export function hallForCm(cm: number): Exclude<HallId, 'dark-room'> {
  if (cm <= CABINET_MAX_CM) return 'cabinet';
  if (cm > NAVE_MIN_CM) return 'nave';
  return 'hall';
}

/**
 * The works of each hall, in hanging order. `works` carries each work's largest
 * side and whether it has its Lit photograph. Light works with a Lit photograph
 * go to the Dark Room once there are enough of them.
 */
export function hangHalls(works: ReadonlyArray<{ id: string; cm: number; lit: boolean }>): Record<HallId, string[]> {
  const out: Record<HallId, string[]> = { cabinet: [], hall: [], nave: [], 'dark-room': [] };
  const lit = works.filter((w) => w.lit);
  const dark = lit.length >= DARK_ROOM_MIN;
  for (const w of works) {
    if (dark && w.lit) out['dark-room'].push(w.id);
    else out[hallForCm(w.cm)].push(w.id);
  }
  return out;
}

/** The halls that have works, in switch order. */
export function openHalls(hung: Record<HallId, string[]>): HallId[] {
  return HALL_IDS.filter((id) => hung[id].length > 0);
}

/** A space Adrian has really built: an installation or a commissioned room (C27). */
export interface BuiltSpace {
  slug: string;
  title: string;
  venue: string;
  city: string;
  date: string;
  role: string;
  /** Photographs under /media/image/. Each is a Photograph, never a Render. */
  photographs: string[];
}

/** Empty until one space is documented (C27). While empty, /gallery/built returns to /gallery. */
export const BUILT_SPACES: BuiltSpace[] = [];
