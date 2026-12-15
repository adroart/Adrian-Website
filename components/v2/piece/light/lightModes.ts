/**
 * The three lights of the light study, in the order the piece page shows them
 * (spaces.md section 4): Day is even daylight, Evening one warm lamp in a
 * darkened room, Lit the piece's own light switched on in the dark. Lit exists
 * only for a work with a lit photograph.
 */
export const LIGHT_MODES = [
  { value: 'day', label: 'Day' },
  { value: 'evening', label: 'Evening' },
  { value: 'lit', label: 'Lit' },
] as const;

export type LightMode = (typeof LIGHT_MODES)[number]['value'];

/** The default light, and what the old values (morning, raking, gallery) now read as. */
export const DEFAULT_LIGHT: LightMode = 'day';

/** Reads ?light=. Unknown and old values (morning, raking, gallery) read as Day. */
export function parseLight(value: string | null): LightMode {
  return LIGHT_MODES.some((m) => m.value === value) ? (value as LightMode) : DEFAULT_LIGHT;
}

/** The light words a work can show: Lit only when it has its lit photograph. */
export function lightModesFor(hasLit: boolean) {
  return LIGHT_MODES.filter((m) => m.value !== 'lit' || hasLit);
}
