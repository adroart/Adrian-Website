import { useMemo } from 'react';

import { tierFor, type Tier } from './capability';
import { isPreview } from './isPreview';
import { useReducedMotion } from './useReducedMotion';

let webgl2Cache: boolean | undefined;

function hasWebGL2(): boolean {
  if (webgl2Cache !== undefined) return webgl2Cache;
  try {
    const canvas = document.createElement('canvas');
    webgl2Cache = !!canvas.getContext('webgl2');
  } catch {
    webgl2Cache = false;
  }
  return webgl2Cache;
}

/**
 * The device tier for this visitor (see capability.ts). On the preview,
 * ?tier=full|light|still forces a tier so each one can be tried and tested.
 */
export function useCapability(): Tier {
  const reducedMotion = useReducedMotion();
  return useMemo(() => {
    if (typeof window === 'undefined') return 'still';
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    const forced = isPreview() ? new URLSearchParams(window.location.search).get('tier') : null;
    return tierFor({
      webgl2: hasWebGL2(),
      memoryGb: nav.deviceMemory,
      saveData: !!nav.connection?.saveData,
      reducedMotion,
      forced,
    });
  }, [reducedMotion]);
}
