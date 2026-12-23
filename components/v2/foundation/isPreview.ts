import { v2Mode } from '../../../utils/v2/launch';

/**
 * The v2 preview: the branch preview host (v2.*) and builds with
 * VITE_ART_EXPERIENCE=1. It decides one thing only: whether a part with no
 * content shows a thin placeholder naming its creation list item, or is absent.
 *
 * It reads the same switch as LAUNCH_FLAGS.artExperience (utils/v2/launch.ts):
 * at launch that switch says "live" on the public host, so placeholders,
 * sample lights and rendered pictures never reach the public site, and a
 * build with VITE_ART_EXPERIENCE=live rehearses exactly that.
 */
export function isPreview(): boolean {
  return v2Mode(
    typeof window !== 'undefined' ? window.location.hostname : undefined,
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_ART_EXPERIENCE,
  ) === 'preview';
}

