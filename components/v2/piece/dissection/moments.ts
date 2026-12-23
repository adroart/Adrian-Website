/**
 * The five moments of the take-apart (features.md FS2): together, separating,
 * open, one layer forward, back together. The arrow keys step through the
 * moments and then layer by layer. Pure, so the unit tests can walk it.
 */
export const MOMENTS = [
  { value: 'together', label: 'Together', spread: 0 },
  { value: 'separating', label: 'Separating', spread: 40 },
  { value: 'open', label: 'Open', spread: 100 },
  { value: 'forward', label: 'One layer forward', spread: 100 },
  { value: 'back', label: 'Back together', spread: 0 },
] as const;

export type Moment = (typeof MOMENTS)[number]['value'];

/** Where the take-apart stands: how far apart (0 to 100) and which layer, if any, is forward. */
export interface TakeApartState {
  spread: number;
  active: number | null;
}

/**
 * The stops the arrow keys step through: together, separating, open, then each
 * layer forward in turn (back panel first), then back together.
 */
export function stops(layerCount: number): TakeApartState[] {
  return [
    { spread: 0, active: null },
    { spread: 40, active: null },
    { spread: 100, active: null },
    ...Array.from({ length: layerCount }, (_, i) => ({ spread: 100, active: i })),
    { spread: 0, active: null },
  ];
}

/**
 * The next stop from the current state, one step right (+1) or left (-1).
 * Between two stops (after a drag), the first press lands on the nearest stop
 * in that direction. Back together reads as together, so left from there stays.
 */
export function step(state: TakeApartState, layerCount: number, dir: 1 | -1): TakeApartState {
  const all = stops(layerCount);
  if (state.active !== null) {
    return all[Math.max(0, Math.min(all.length - 1, 3 + state.active + dir))];
  }
  const at = [0, 40, 100].indexOf(state.spread);
  if (at === -1) {
    const ahead = dir === 1 ? [0, 40, 100].findIndex((s) => s > state.spread) : [0, 40, 100].map((s) => s < state.spread).lastIndexOf(true);
    return all[ahead];
  }
  return all[Math.max(0, Math.min(all.length - 1, at + dir))];
}

/** The still for each moment, for reduced motion: the state it shows. */
export function stillFor(moment: Moment, forwardLayer = 2): TakeApartState {
  if (moment === 'forward') return { spread: 100, active: forwardLayer };
  const m = MOMENTS.find((x) => x.value === moment)!;
  return { spread: m.spread, active: null };
}

/** The caption of one layer, in the form "3 of 8 · name · material · thickness". */
export function layerCaption(index: number, count: number, layer: { name: string; material?: string; thicknessMm: number }): string {
  return [`${index + 1} of ${count}`, layer.name, layer.material, `${layer.thicknessMm} mm`].filter(Boolean).join(' · ');
}
