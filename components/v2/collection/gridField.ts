/**
 * The infinite grid behind Wander (Adrian, 16 December 2026: "I like the
 * artworks as a grid. More as column rows, and they can be sorted. So if you
 * click on something and you want to see all mandalas, the other ones animate
 * and drop away, and they come together."). Pure, so it is tested directly.
 *
 * Every work has a cell in rows and columns, in the chosen order. A filter
 * keeps the matching works and closes them up into the first cells; the
 * others keep their old place and are marked out, so the page can let them
 * drop away while the matches glide together. The grid then repeats in every
 * direction (endlessField.ts), so it never ends.
 */
import { displayWidth, MAX_W, SPACING } from '../../../data/v2/hang';

export interface GridItem {
  id: string;
  group: string;
  title: string;
  /** Largest measured side in cm, or null. Sets the work's size in its cell. */
  cm: number | null;
  /** Lowest published price, or null when it has none. For the price order. */
  price?: number | null;
  /**
   * The work's drawn size on the canvas, in canvas pixels, from its real
   * measurements on one shared scale (canvasSize.ts, A42). The grid gives it
   * as many units of room as that takes, so a wide piece stands wide.
   */
  box?: { w: number; h: number };
}

export type GridSort = 'series' | 'size' | 'title' | 'price';

export const GRID_SORTS: ReadonlyArray<{ value: GridSort; label: string }> = [
  { value: 'series', label: 'Series' },
  { value: 'size', label: 'Size' },
  { value: 'title', label: 'Title' },
  { value: 'price', label: 'Price' },
];

/** Centre to centre, keeping Adrian's spacing rule: the gap is at least 1.5 times the widest work. */
export const CELL = Math.round(MAX_W * (1 + SPACING));
/** The grid packs on half cells, so a small work takes one unit and a large one as many as its real size needs. */
export const UNIT = CELL / 2;
/** Clear ground kept around a work inside the units it takes. */
export const GROUND = 44;

export interface GridCell {
  id: string;
  x: number;
  y: number;
  /** Drawn width and height: the work's real size on the shared scale. */
  w: number;
  h: number;
  /** Units of the grid the work takes, across and down. */
  spanW: number;
  spanH: number;
  /** False for a work the filter leaves out: it drops away. */
  in: boolean;
}

export interface GridLayout {
  cells: GridCell[];
  columns: number;
  rows: number;
  /** One repeat of the grid, for the endless field. */
  tile: { w: number; h: number };
  /** How many works match. */
  count: number;
}

const byTitle = (a: GridItem, b: GridItem) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id);

export function sortItems(items: readonly GridItem[], sort: GridSort): GridItem[] {
  const list = [...items];
  if (sort === 'title') return list.sort(byTitle);
  // Price: lowest first, works without a published price after them.
  if (sort === 'price') return list.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity) || byTitle(a, b));
  if (sort === 'size') return list.sort((a, b) => (b.cm ?? -1) - (a.cm ?? -1) || byTitle(a, b));
  // Series: series in the order they first appear in the catalogue, works by title within.
  const order = new Map<string, number>();
  items.forEach((it) => {
    if (!order.has(it.group)) order.set(it.group, order.size);
  });
  return list.sort((a, b) => order.get(a.group)! - order.get(b.group)! || byTitle(a, b));
}

/**
 * Columns for n works: a little wider than square, never fewer than 3, and
 * the count near that which leaves the fewest empty cells in the
 * last row, so the repeating grid shows as few holes as it can.
 */
export function columnsFor(n: number): number {
  const base = Math.max(3, Math.ceil(Math.sqrt(Math.max(1, n) * 1.5)));
  let best = base;
  let bestEmpty = Infinity;
  for (let c = Math.max(3, base - 2); c <= base + 4; c += 1) {
    const empty = (c - (n % c)) % c;
    if (empty < bestEmpty || (empty === bestEmpty && Math.abs(c - base) < Math.abs(best - base))) {
      best = c;
      bestEmpty = empty;
    }
  }
  return best;
}

/** The drawn box of a work: its real size when the record gives one, else the old display width, square. */
export function boxOf(it: GridItem): { w: number; h: number } {
  if (it.box) return it.box;
  const w = displayWidth(it.cm);
  return { w, h: w };
}

const unitsFor = (px: number) => Math.max(1, Math.ceil((px + GROUND) / UNIT));
const spanOf = (it: GridItem) => {
  const box = boxOf(it);
  return { w: unitsFor(box.w), h: unitsFor(box.h) };
};

/**
 * Packs works into rows and columns of units, in order. Each takes the first
 * free block of units its size needs; smaller works after it fill the holes a
 * large one leaves, so the grid stays tight.
 */
function pack(list: readonly GridItem[], columns: number): { at: Array<{ col: number; row: number }>; rows: number } {
  const taken = new Set<number>();
  const key = (col: number, row: number) => row * columns + col;
  let rows = 0;
  let firstFree = 0;
  const at = list.map((it) => {
    const span = spanOf(it);
    const sw = Math.min(span.w, columns);
    const sh = span.h;
    for (let k = sw === 1 && sh === 1 ? firstFree : 0; ; k += 1) {
      const col = k % columns;
      const row = Math.floor(k / columns);
      if (col + sw > columns) continue;
      let free = true;
      for (let dy = 0; dy < sh && free; dy += 1) for (let dx = 0; dx < sw; dx += 1) if (taken.has(key(col + dx, row + dy))) free = false;
      if (!free) continue;
      for (let dy = 0; dy < sh; dy += 1) for (let dx = 0; dx < sw; dx += 1) taken.add(key(col + dx, row + dy));
      while (taken.has(firstFree)) firstFree += 1;
      rows = Math.max(rows, row + sh);
      return { col, row };
    }
  });
  return { at, rows };
}

export function arrangeGrid(items: readonly GridItem[], sort: GridSort, match: (item: GridItem) => boolean = () => true): GridLayout {
  const sorted = sortItems(items, sort);
  const matching = sorted.filter(match);
  const unitsOf = (list: readonly GridItem[]) => list.reduce((n, it) => n + spanOf(it).w * spanOf(it).h, 0);
  const widest = (list: readonly GridItem[]) => list.reduce((n, it) => Math.max(n, spanOf(it).w), 1);
  const columns = Math.max(columnsFor(unitsOf(matching)), widest(matching));
  const allColumns = Math.max(columnsFor(unitsOf(sorted)), widest(sorted));
  const packed = pack(matching, columns);
  const packedAll = matching.length === sorted.length ? packed : pack(sorted, allColumns);
  const index = new Map(matching.map((it, k) => [it.id, k]));
  const cells: GridCell[] = sorted.map((it, k) => {
    const at = index.get(it.id);
    const span = spanOf(it);
    const box = boxOf(it);
    const p = at === undefined ? packedAll.at[k] : packed.at[at];
    return { id: it.id, x: (p.col + span.w / 2) * UNIT, y: (p.row + span.h / 2) * UNIT, w: box.w, h: box.h, spanW: span.w, spanH: span.h, in: at !== undefined };
  });
  const rows = Math.max(1, packed.rows);
  return { cells, columns, rows, tile: { w: columns * UNIT, h: rows * UNIT }, count: matching.length };
}

/** The series a filter row offers, in catalogue order, with how many works each holds. */
export function groupsOf(items: readonly GridItem[]): Array<{ name: string; count: number }> {
  const out = new Map<string, number>();
  for (const it of items) out.set(it.group, (out.get(it.group) ?? 0) + 1);
  return [...out].map(([name, count]) => ({ name, count }));
}
