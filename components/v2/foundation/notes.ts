import { isPreview } from './isPreview';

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
