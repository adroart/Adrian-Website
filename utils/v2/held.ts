/**
 * Held (features.md FS13): what a visitor saved, on their device only. No
 * account, no server. It becomes the inquiry, and the inquiry shows exactly
 * what will be sent. Pure functions over a storage, so the tray, the piece
 * page and the conversation all read one list.
 */

export const HELD_KEY = 'v2.held.v1';
/** Raised from 12 when holding became a touch on the canvas (A32): marking the ones you like across 170 works needs room. */
export const HELD_MAX = 48;
export const HELD_EVENT = 'v2-held-change';

export interface HeldItem {
  workId: string;
  /** The size chosen when it was held, if the work has sizes. */
  size?: string;
  addedAt: number;
}

interface Store {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

const ID = /^[A-Za-z0-9-]{1,64}$/;

function valid(x: unknown): x is HeldItem {
  const i = x as HeldItem;
  return !!i && typeof i.workId === 'string' && ID.test(i.workId) && typeof i.addedAt === 'number' && (i.size === undefined || (typeof i.size === 'string' && i.size.length <= 32));
}

export function readHeld(store: Store | null | undefined): HeldItem[] {
  if (!store) return [];
  try {
    const list = JSON.parse(store.getItem(HELD_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter(valid).slice(0, HELD_MAX) : [];
  } catch {
    return [];
  }
}

function write(store: Store | null | undefined, list: HeldItem[]): HeldItem[] {
  try {
    store?.setItem(HELD_KEY, JSON.stringify(list));
  } catch {
    // storage full or private: the list lasts for this page only
  }
  return list;
}

export const sameItem = (a: Pick<HeldItem, 'workId' | 'size'>, b: Pick<HeldItem, 'workId' | 'size'>) =>
  a.workId === b.workId && (a.size ?? '') === (b.size ?? '');

export function isHeld(list: HeldItem[], workId: string, size?: string): boolean {
  return list.some((i) => sameItem(i, { workId, size }));
}

/** Adds to the front; the same work and size is never held twice; the oldest falls off past the limit. */
export function hold(store: Store | null | undefined, workId: string, size?: string, now = Date.now()): HeldItem[] {
  if (!ID.test(workId)) return readHeld(store);
  const rest = readHeld(store).filter((i) => !sameItem(i, { workId, size }));
  return write(store, [{ workId, ...(size ? { size } : {}), addedAt: now }, ...rest].slice(0, HELD_MAX));
}

export function release(store: Store | null | undefined, workId: string, size?: string): HeldItem[] {
  return write(store, readHeld(store).filter((i) => !sameItem(i, { workId, size })));
}

export function clearHeld(store: Store | null | undefined): HeldItem[] {
  return write(store, []);
}

/** What the inquiry carries: work ids with their sizes, e.g. "UL-102 · 90 cm". */
export function heldForInquiry(list: HeldItem[]): string[] {
  return list.map((i) => (i.size ? `${i.workId} · ${i.size}` : i.workId));
}
