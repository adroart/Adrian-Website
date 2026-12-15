/**
 * The v2 preview: the branch preview host (v2.*) and local builds with
 * VITE_ART_EXPERIENCE=1. It decides one thing only: whether a part with no
 * content shows a thin placeholder naming its creation list item, or is absent.
 *
 * It is the same host check as LAUNCH_FLAGS.artExperience, written out here on
 * purpose and never a second flag: at launch the flag becomes `true` on main,
 * while this stays false on the live host, so placeholders never reach the
 * public site. See todo/plans/rebuild/framework/structure.md, Feature flag.
 */
export function isPreview(): boolean {
  if (typeof window !== 'undefined' && window.location.hostname.startsWith('v2.')) return true;
  return (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_ART_EXPERIENCE === '1';
}
