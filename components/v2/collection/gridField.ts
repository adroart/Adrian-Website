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
/**
 * The works are not held to a strict grid (Adrian, 16 December 2026: "It doesn't
 * need to be a perfect grid, just work with them in a way where they can come
 * together", A44). They pack on a fine unit, each taking only the ground its
 * own size needs, so large and small works nestle together.
 */
export const UNIT = CELL / 10;
/** Clear ground kept around a work inside the units it takes. */
export const GROUND = 70;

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
  /** Things that live in the wall among the works without being works (a note), where they were given. */
  extras: GridCell[];
}

/** Something set into the wall among the works: it takes ground like a work, in the middle of them, and only when more works than `min` are showing. */
export interface GridExtra {
  item: GridItem;
  min: number;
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
function pack(list: readonly GridItem[], columns: number, kept: ReadonlyArray<{ col: number; row: number; w: number; h: number }> = []): { at: Array<{ col: number; row: number }>; rows: number } {
  const taken: Uint8Array[] = [];
  const row = (r: number) => {
    while (taken.length <= r) taken.push(new Uint8Array(columns));
    return taken[r];
  };
  let rows = 0;
  // Ground kept free of works (the note in the middle): the works pack around it.
  for (const k of kept) {
    for (let dy = 0; dy < k.h; dy += 1) row(k.row + dy).fill(1, k.col, k.col + k.w);
    rows = Math.max(rows, k.row + k.h);
  }
  // Every unit before this one is taken, so the search for free ground starts here.
  let firstFree = 0;
  while (row(Math.floor(firstFree / columns))[firstFree % columns]) firstFree += 1;
  const at = list.map((it) => {
    const span = spanOf(it);
    const sw = Math.min(span.w, columns);
    const sh = span.h;
    for (let k = firstFree; ; k += 1) {
      const col = k % columns;
      const r = Math.floor(k / columns);
      if (col + sw > columns) continue;
      let free = true;
      for (let dy = 0; dy < sh && free; dy += 1) {
        const line = row(r + dy);
        for (let dx = 0; dx < sw; dx += 1) {
          if (line[col + dx]) {
            free = false;
            break;
          }
        }
      }
      if (!free) continue;
      for (let dy = 0; dy < sh; dy += 1) row(r + dy).fill(1, col, col + sw);
      while (row(Math.floor(firstFree / columns))[firstFree % columns]) firstFree += 1;
      rows = Math.max(rows, r + sh);
      return { col, row: r };
    }
  });
  return { at, rows };
}

export function arrangeGrid(items: readonly GridItem[], sort: GridSort, match: (item: GridItem) => boolean = () => true, extras: readonly GridExtra[] = []): GridLayout {
  const sorted = sortItems(items, sort);
  const matching = sorted.filter(match);
  const unitsOf = (list: readonly GridItem[]) => list.reduce((n, it) => n + spanOf(it).w * spanOf(it).h, 0);
  const widest = (list: readonly GridItem[]) => list.reduce((n, it) => Math.max(n, spanOf(it).w), 1);
  const columns = Math.max(columnsFor(unitsOf(matching)), widest(matching), ...extras.map((e) => spanOf(e.item).w));
  const allColumns = Math.max(columnsFor(unitsOf(sorted)), widest(sorted));
  // An extra stands in the middle of the matching works: its ground is kept and the works pack around it.
  const set = extras.filter((e) => matching.length > e.min).slice(0, 1);
  const midRow = Math.ceil(unitsOf(matching) / columns / 2);
  const keptGround = set.map((e) => {
    const span = spanOf(e.item);
    return { col: Math.max(0, Math.floor((columns - span.w) / 2)), row: Math.max(0, midRow - Math.floor(span.h / 2)), w: Math.min(span.w, columns), h: span.h };
  });
  const packed = pack(matching, columns, keptGround);
  const packedAll = matching.length === sorted.length && !set.length ? packed : pack(sorted, allColumns);
  const index = new Map(matching.map((it, k) => [it.id, k]));
  const cellFor = (it: GridItem, p: { col: number; row: number }, inGrid: boolean): GridCell => {
    const span = spanOf(it);
    const box = boxOf(it);
    return { id: it.id, x: (p.col + span.w / 2) * UNIT, y: (p.row + span.h / 2) * UNIT, w: box.w, h: box.h, spanW: span.w, spanH: span.h, in: inGrid };
  };
  const cells: GridCell[] = sorted.map((it, k) => {
    const at = index.get(it.id);
    return cellFor(it, at === undefined ? packedAll.at[k] : packed.at[at], at !== undefined);
  });
  const extraCells = set.map((e, k) => cellFor(e.item, keptGround[k], true));
  const rows = Math.max(1, packed.rows);
  return { cells, columns, rows, tile: { w: columns * UNIT, h: rows * UNIT }, count: matching.length, extras: extraCells };
}

/** The series a filter row offers, in catalogue order, with how many works each holds. */
export function groupsOf(items: readonly GridItem[]): Array<{ name: string; count: number }> {
  const out = new Map<string, number>();
  for (const it of items) out.set(it.group, (out.get(it.group) ?? 0) + 1);
  return [...out].map(([name, count]) => ({ name, count }));
}
