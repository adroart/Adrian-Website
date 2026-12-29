/**
 * The pieces light can move over (canon P56). Each needs the file of its own
 * layers, so a new one joins when Adrian gives its layer file: make its depth
 * picture with scripts/v2/light/make_depth.py and add its line here.
 */
export const MOVING_LIGHTS: Record<string, { depth: string }> = {
  'SIG-105': { depth: '/v2/light/SIG-105.webp' },
};

export const hasMovingLight = (workId: string): boolean => workId in MOVING_LIGHTS;

type Asks = { requestPermission?: () => Promise<string> };
const orientation = (): Asks | undefined =>
  (typeof window === 'undefined' ? undefined : (window as unknown as { DeviceOrientationEvent?: Asks }).DeviceOrientationEvent);

/** An iPhone tells a page how it is held only after a touch that asks for it. */
export const tiltNeedsAsking = (): boolean => typeof orientation()?.requestPermission === 'function' && !!window.matchMedia?.('(hover: none)').matches;
export const TILT_ALLOWED = 'v2-tilt-allowed';
export async function askTilt(): Promise<boolean> {
  try {
    const yes = (await orientation()?.requestPermission?.()) === 'granted';
    if (yes) window.dispatchEvent(new Event(TILT_ALLOWED));
    return yes;
  } catch {
    return false;
  }
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Where the light stands over the art, -1 to 1 each way, for a pointer at (x, y); null when the pointer is far from the piece. */
export function lightAt(x: number, y: number, box: { left: number; top: number; width: number; height: number }): { x: number; y: number } | null {
  if (!box.width || !box.height) return null;
  const u = ((x - box.left) / box.width) * 2 - 1;
  const v = ((y - box.top) / box.height) * 2 - 1;
  if (Math.abs(u) > 1.7 || Math.abs(v) > 1.7) return null;
  return { x: clamp(u, -1, 1), y: clamp(v, -1, 1) };
}

/** On glass there is no pointer: as the page scrolls, the light crosses the piece. */
export function lightFromScroll(box: { top: number; height: number }, screen: number): { x: number; y: number } {
  const t = clamp((box.top + box.height / 2) / Math.max(1, screen), 0, 1);
  return { x: clamp((0.5 - t) * 3.2, -1, 1), y: -0.45 };
}

/** How far the phone is turned from the way it was first held. Twenty degrees carries the light all the way across. */
export function lightFromTilt(now: { beta: number; gamma: number }, first: { beta: number; gamma: number }): { x: number; y: number } {
  return { x: clamp((now.gamma - first.gamma) / 20, -1, 1), y: clamp((now.beta - first.beta) / 20 - 0.35, -1, 1) };
}
