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

/**
 * The notes meant for Adrian (placeholder boxes and "Placeholder" labels) stay hidden on the preview
 * unless he asks for them with ?notes=1, so the preview looks like the site a visitor will see
 * (site review, 23 Dec 2026). ?notes=0 hides them again; the choice is remembered on this device.
 * Photograph and render labels are not notes: they always show (F7).
 */
export function syncNotes(search: string): void {
  if (typeof document === 'undefined') return;
  const asked = new URLSearchParams(search).get('notes');
  let on = false;
  try {
    if (asked === '1' || asked === '0') localStorage.setItem('v2-notes', asked);
    on = localStorage.getItem('v2-notes') === '1';
  } catch {
    on = asked === '1';
  }
  document.documentElement.toggleAttribute('data-v2-notes', on && isPreview());
}
