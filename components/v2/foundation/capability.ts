/**
 * Device tiers (framework features.md, Device tiers; backlog BP6). Every
 * signature feature picks one tier when it mounts:
 *   full  · WebGL2, 4 GB memory or more, no data saver: real time 3D
 *   light · older or low memory phones, or data saver on: pre-rendered frames
 *   still · no WebGL, reduced motion, or a failed load: the still state and words
 * Pure, so it is tested directly; the hook in useCapability.ts reads the browser.
 */
export type Tier = 'full' | 'light' | 'still';

export interface DeviceSignals {
  webgl2: boolean;
  /** navigator.deviceMemory in GB, when the browser reports it. */
  memoryGb?: number;
  saveData: boolean;
  reducedMotion: boolean;
  /** ?tier= on the preview, for testing each tier. */
  forced?: string | null;
}

export const FULL_MIN_MEMORY_GB = 4;

export function parseTier(value: string | null | undefined): Tier | null {
  return value === 'full' || value === 'light' || value === 'still' ? value : null;
}

export function tierFor(s: DeviceSignals): Tier {
  const forced = parseTier(s.forced);
  if (forced) return forced;
  if (s.reducedMotion || !s.webgl2) return 'still';
  if (s.saveData) return 'light';
  if (s.memoryGb !== undefined && s.memoryGb < FULL_MIN_MEMORY_GB) return 'light';
  return 'full';
}

/** A tier one step down, for a part whose 3D chunk or model failed to load. */
export function stepDown(tier: Tier): Tier {
  return tier === 'full' ? 'light' : 'still';
}
