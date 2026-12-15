/**
 * The hang of the Wander canvas (spaces.md, The Collection, Wander). Works sit
 * in loose constellations by series. Adrian said the earlier canvas sat too
 * close, so one rule is fixed: the gap between two works is never less than
 * one and a half times the width of the larger one.
 *
 * Phase 1 computes the hang from the catalogue, deterministically, so it is
 * the same on every visit. Each work is laid out as a square box of its display
 * width (the photograph is contained inside it). Phase 2 replaces this with a
 * hand-tuned hang from scripts/v2/build-hang using the cut-outs (C16), checked
 * by the same `spacingViolations`.
 */

export interface HangInput {
  id: string;
  group: string;
  /** The work's largest measured side in cm, or null. Drives its display width. */
  cm: number | null;
}

export interface HangSpot {
  id: string;
  group: string;
  /** Centre, in canvas pixels at zoom 1. */
  x: number;
  y: number;
  /** Width (and height) of the work's box. */
  w: number;
}

export interface HangGroup {
  name: string;
  x: number;
  y: number;
}

export const MAX_W = 220;
const MIN_W = 110;
export const SPACING = 1.5;
const PITCH = MAX_W * (1 + SPACING) + 0; // 550: centre to centre
const GROUPS_PER_ROW = 3;

export function displayWidth(cm: number | null): number {
  if (cm == null) return 150;
  return Math.round(Math.min(MAX_W, Math.max(MIN_W, 90 + cm * 1.1)));
}

function unit(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

export function buildHang(works: HangInput[]): { spots: HangSpot[]; groups: HangGroup[]; width: number; height: number } {
  const order: string[] = [];
  const byGroup = new Map<string, HangInput[]>();
  for (const w of works) {
    if (!byGroup.has(w.group)) {
      byGroup.set(w.group, []);
      order.push(w.group);
    }
    byGroup.get(w.group)!.push(w);
  }

  const spots: HangSpot[] = [];
  const groups: HangGroup[] = [];
  let originX = 0;
  let originY = 0;
  let rowHeight = 0;
  let width = 0;

  order.forEach((name, gi) => {
    const list = byGroup.get(name)!;
    const cols = Math.max(1, Math.ceil(Math.sqrt(list.length * 1.4)));
    const rows = Math.ceil(list.length / cols);
    if (gi > 0 && gi % GROUPS_PER_ROW === 0) {
      originX = 0;
      originY += rowHeight + PITCH;
      rowHeight = 0;
    }
    groups.push({ name, x: originX + PITCH / 2 - MAX_W / 2, y: originY });
    const top = originY + PITCH * 0.6;
    list.forEach((item, i) => {
      const w = displayWidth(item.cm);
      const col = i % cols;
      const row = Math.floor(i / cols);
      const slack = (MAX_W - w) * 0.4;
      const jx = (unit(`${item.id}x`) - 0.5) * slack;
      const jy = (unit(`${item.id}y`) - 0.5) * slack;
      spots.push({
        id: item.id,
        group: name,
        x: Math.round(originX + PITCH / 2 + col * PITCH + (row % 2 ? PITCH / 2 : 0) + jx),
        y: Math.round(top + PITCH / 2 + row * PITCH + jy),
        w,
      });
    });
    const groupW = cols * PITCH + PITCH / 2;
    originX += groupW + PITCH;
    width = Math.max(width, originX);
    rowHeight = Math.max(rowHeight, PITCH * 0.6 + rows * PITCH);
  });

  return { spots, groups, width, height: originY + rowHeight + PITCH / 2 };
}

/**
 * Every pair of works that breaks the spacing rule. The gap between two boxes
 * is the larger of their horizontal and vertical clearances.
 */
export function spacingViolations(spots: HangSpot[]): Array<[string, string, number]> {
  const out: Array<[string, string, number]> = [];
  for (let i = 0; i < spots.length; i += 1) {
    for (let j = i + 1; j < spots.length; j += 1) {
      const a = spots[i];
      const b = spots[j];
      const gapX = Math.abs(a.x - b.x) - (a.w + b.w) / 2;
      const gapY = Math.abs(a.y - b.y) - (a.w + b.w) / 2;
      const gap = Math.max(gapX, gapY);
      const need = SPACING * Math.max(a.w, b.w);
      if (gap < need - 0.5) out.push([a.id, b.id, Math.round(gap)]);
    }
  }
  return out;
}
