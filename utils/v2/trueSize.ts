/**
 * True size (backlog 2F.2, features.md FS8). A screen does not know its own
 * pixel density, so the visitor holds a bank card to the screen once and
 * matches a drawn card to it. That gives CSS pixels per millimetre for this
 * device, stored on the device only. Until then every size reads APPROXIMATE.
 */

/** ISO/IEC 7810 ID-1: every bank card is 85.60 by 53.98 mm. */
export const CARD_W_MM = 85.6;
export const CARD_H_MM = 53.98;

/** The CSS reference pixel: 96 per inch. Right on most desktops, wrong on many phones. */
export const NOMINAL_PX_PER_MM = 96 / 25.4;

export const STORAGE_KEY = 'v2.trueSize.v1';

export interface Calibration {
  pxPerMm: number;
  /** True once the visitor matched the card. */
  calibrated: boolean;
  /** The screen it was measured on, so a new screen asks again. */
  screen?: string;
}

/** Bounds for a believable calibration: a card between 45% and 300% of nominal. */
const MIN = NOMINAL_PX_PER_MM * 0.45;
const MAX = NOMINAL_PX_PER_MM * 3;

export function fromCardWidth(cardPx: number): number {
  return Math.min(MAX, Math.max(MIN, cardPx / CARD_W_MM));
}

export function screenKey(w: number, h: number, dpr: number): string {
  return `${Math.min(w, h)}x${Math.max(w, h)}@${Math.round(dpr * 100) / 100}`;
}

interface Store {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem?(k: string): void;
}

export function loadCalibration(store: Store | null | undefined, screen?: string): Calibration {
  const fallback: Calibration = { pxPerMm: NOMINAL_PX_PER_MM, calibrated: false };
  if (!store) return fallback;
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const c = JSON.parse(raw) as Calibration;
    if (typeof c.pxPerMm !== 'number' || c.pxPerMm < MIN || c.pxPerMm > MAX) return fallback;
    if (screen && c.screen && c.screen !== screen) return fallback;
    return { pxPerMm: c.pxPerMm, calibrated: true, screen: c.screen };
  } catch {
    return fallback;
  }
}

export function saveCalibration(store: Store | null | undefined, pxPerMm: number, screen?: string): Calibration {
  const c: Calibration = { pxPerMm: Math.min(MAX, Math.max(MIN, pxPerMm)), calibrated: true, screen };
  try {
    store?.setItem(STORAGE_KEY, JSON.stringify(c));
  } catch {
    // Private browsing: the calibration lasts for this visit only.
  }
  return c;
}

export function clearCalibration(store: Store | null | undefined): void {
  try {
    store?.removeItem?.(STORAGE_KEY);
  } catch {
    // nothing stored
  }
}

export function mmToPx(mm: number, c: Pick<Calibration, 'pxPerMm'>): number {
  return mm * c.pxPerMm;
}

/** The honest label for a size on screen. */
export function sizeLabel(c: Pick<Calibration, 'calibrated'>): string {
  return c.calibrated ? 'True size' : 'Approximate size';
}

/**
 * The crop that shows a region of the work at real size: how wide to draw the
 * whole photograph (in px) and where to shift it so the region's centre sits
 * in the window. `focus` is a point in the photograph, 0 to 1 on each axis.
 */
export function trueSizeCrop(
  work: { widthCm: number; heightCm: number },
  windowMm: number,
  c: Pick<Calibration, 'pxPerMm'>,
  focus: { x: number; y: number } = { x: 0.5, y: 0.5 },
) {
  const imageW = work.widthCm * 10 * c.pxPerMm;
  const imageH = work.heightCm * 10 * c.pxPerMm;
  const win = windowMm * c.pxPerMm;
  const clamp = (v: number, size: number) => Math.min(0, Math.max(win - size, v));
  return {
    windowPx: win,
    imageW,
    imageH,
    offsetX: clamp(win / 2 - focus.x * imageW, imageW),
    offsetY: clamp(win / 2 - focus.y * imageH, imageH),
    /** The window shows less than the whole work. */
    isDetail: windowMm < Math.max(work.widthCm, work.heightCm) * 10,
  };
}
