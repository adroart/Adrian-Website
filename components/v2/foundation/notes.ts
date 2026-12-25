import { isPreview } from './isPreview';

/**
 * The notes meant for Adrian (placeholder boxes and "Placeholder" labels) stay hidden on the preview
 * unless he asks for them with ?notes=1, so the preview looks like the site a visitor will see
 * (site review, 23 Dec 2026). ?notes=0 hides them again; the choice is remembered on this device.
 * Photograph and render labels are not notes: they always show (F7), and so does the
 * small Sample stamp on words nobody really left (canon G47).
 */
export function syncNotes(search: string): void {
  if (typeof document === 'undefined') return;
  const asked = new URLSearchParams(search).get('notes');
  try {
    if (asked === '1' || asked === '0') localStorage.setItem('v2-notes', asked);
  } catch { /* no storage: the address alone decides */ }
  document.documentElement.toggleAttribute('data-v2-notes', notesOn(search));
}

/** Whether Adrian has his notes on: asked in this address, or remembered on this device. Never on the live site. */
export function notesOn(search: string = typeof window === 'undefined' ? '' : window.location.search): boolean {
  if (typeof window === 'undefined' || !isPreview()) return false;
  const asked = new URLSearchParams(search).get('notes');
  if (asked === '1' || asked === '0') return asked === '1';
  try {
    return localStorage.getItem('v2-notes') === '1';
  } catch {
    return false;
  }
}
