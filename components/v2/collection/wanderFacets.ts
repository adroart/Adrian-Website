/**
 * Two more ways to narrow Wander (A18: "more filters, better structured"):
 * Colour, from data/v2/workColours.ts, and Place, from the works caretakers
 * have placed on the globe (/api/atlas). Pure, so it is tested directly.
 *
 * Place only offers what is true: no row at all until a work is placed (A13,
 * never claim a crowd), then "Anywhere on the globe" and each city.
 */
import { COLOUR_LABELS, COLOUR_ORDER, WORK_COLOURS, type ColourFamily } from '../../../data/v2/workColours';
import { GRID_BASE_GLOW } from '../../../utils/resonantGrid';

export const ON_GLOBE = 'globe';

export interface PlacedWork {
  artworkId: string;
  city: string;
  glow: number;
}

export function readColour(v: string | null): ColourFamily | null {
  return v && (COLOUR_ORDER as string[]).includes(v) ? (v as ColourFamily) : null;
}

export function hasColour(id: string, colour: ColourFamily | null): boolean {
  return colour === null || (WORK_COLOURS[id] ?? []).includes(colour);
}

/** The colours that at least one of these works is in, in the row's order, with labels. */
export function colourOptions(ids: readonly string[]): Array<{ value: ColourFamily; label: string }> {
  const present = new Set(ids.flatMap((id) => WORK_COLOURS[id] ?? []));
  return COLOUR_ORDER.filter((c) => present.has(c)).map((c) => ({ value: c, label: COLOUR_LABELS[c] }));
}

/** Cities with a placed work, most works first. Empty while nothing is placed. */
export function placeOptions(placed: readonly PlacedWork[] | null): string[] {
  if (!placed?.length) return [];
  const count = new Map<string, number>();
  for (const p of placed) count.set(p.city, (count.get(p.city) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([c]) => c);
}

export function isPlaced(id: string, place: string | null, placed: readonly PlacedWork[] | null): boolean {
  if (place === null) return true;
  return (placed ?? []).some((p) => p.artworkId === id && (place === ON_GLOBE || p.city === place));
}

/**
 * How brightly the light behind a work burns, 0 to 1: nothing for a work no
 * caretaker has placed, a soft light at the base glow, full when fed most
 * (the same glow the globe shows, utils/resonantGrid.ts).
 */
export function lightOf(id: string, placed: readonly PlacedWork[] | null): number {
  let best = -1;
  for (const p of placed ?? []) if (p.artworkId === id && p.glow > best) best = p.glow;
  if (best < 0) return 0;
  const k = Math.max(0, Math.min(1, (best - GRID_BASE_GLOW) / (1 - GRID_BASE_GLOW)));
  return 0.35 + 0.65 * k;
}
