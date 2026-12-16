/**
 * The one switch for version 2 (canon/launch-plan.md, step "The switch").
 *
 * Three states, decided the same way by the page, the build scripts and the
 * Pages Functions, so they can never disagree:
 *
 *   off      the live site as it is today.
 *   preview  version 2 with its labelled stand-ins: placeholders that name
 *            what is still to be made, sample lights, rendered pictures.
 *   live     version 2 as the public sees it: no stand-ins, real content only.
 *
 * LAUNCH: change V2_LAUNCHED to true on `main`. Nothing else. Rollback is
 * changing it back. A host starting with "v2." stays a preview after launch,
 * so stand-ins keep a home.
 *
 * VITE_ART_EXPERIENCE picks a state for one build or one Pages environment:
 *   "1"     preview (local work, the v2 tests, a branch preview).
 *   "live"  the launch rehearsal: exactly what the public will see, before
 *           the switch is flipped. Never set either on production.
 */
export const V2_LAUNCHED = false;

export type V2Mode = 'off' | 'preview' | 'live';

export function v2Mode(hostname: string | undefined, envValue: string | undefined, launched: boolean = V2_LAUNCHED): V2Mode {
  if (envValue === 'live') return 'live';
  if (envValue === '1') return 'preview';
  if (hostname?.startsWith('v2.')) return 'preview';
  return launched ? 'live' : 'off';
}

/** Version 2 pages are served at all (preview or live). */
export function v2On(hostname: string | undefined, envValue: string | undefined, launched: boolean = V2_LAUNCHED): boolean {
  return v2Mode(hostname, envValue, launched) !== 'off';
}
