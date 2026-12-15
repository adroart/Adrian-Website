/** The four lights of the light study, in the order the piece page shows them. */
export const LIGHT_MODES = [
  { value: 'morning', label: 'Morning' },
  { value: 'raking', label: 'Raking' },
  { value: 'evening', label: 'Evening' },
  { value: 'gallery', label: 'Gallery' },
] as const;

export type LightMode = (typeof LIGHT_MODES)[number]['value'];

export function parseLight(value: string | null): LightMode {
  return LIGHT_MODES.some((m) => m.value === value) ? (value as LightMode) : 'gallery';
}
