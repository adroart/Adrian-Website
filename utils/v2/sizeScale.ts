/**
 * The size scale in the room's side panel (Adrian, 18 December 06:50): "the
 * whole goal is to have the preset for small, medium, and large, but be able
 * to go even bigger than that through the scale. So maybe the first half are
 * the presets and then the other ones are a bit more custom."
 *
 * The first half of the track holds up to three presets taken from the
 * piece's real sizes. The second half runs on from the largest preset to the
 * largest size this wall can take, in steps of five centimetres, made to
 * order. A custom size keeps the piece's own proportions: only its width is
 * chosen and the height follows, so the art is never skewed (ruling A43).
 */

export interface SizeOption {
  /** The size as the address and the inquiry carry it. */
  size: string;
  widthCm: number;
  heightCm: number;
}

export type PresetName = 'Small' | 'Medium' | 'Large' | 'Its size';

export interface Preset extends SizeOption {
  name: PresetName;
}

export interface SizeScale {
  presets: Preset[];
  /** Width of the largest preset: where the custom half begins. */
  fromCm: number;
  /** The largest width this wall can take. */
  toCm: number;
  /** False when the wall leaves no room to go bigger: the presets then take the whole track. */
  custom: boolean;
}

/** Where the presets end and bigger begins, as a share of the track (presets a little wider, 18 December 10:04). */
export const SPLIT = 60;
/** Custom widths move in steps of this many centimetres. */
export const CUSTOM_STEP_CM = 5;
/** The smallest width a visitor can type. */
export const CUSTOM_MIN_CM = 20;
/** Less room than this above the largest preset leaves no custom half. */
const MIN_CUSTOM_SPAN_CM = 10;

/**
 * Up to three presets from the sizes that fit, smallest to largest. With more
 * than three, Medium is the piece's own size when it sits between, else the
 * size in the middle.
 */
export function pickPresets(options: SizeOption[], own?: string): Preset[] {
  const sorted = [...options].sort((a, b) => a.widthCm - b.widthCm);
  if (sorted.length === 0) return [];
  if (sorted.length === 1) return [{ ...sorted[0], name: 'Its size' }];
  if (sorted.length === 2) return [{ ...sorted[0], name: 'Small' }, { ...sorted[1], name: 'Large' }];
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const inner = sorted.slice(1, -1);
  const middle = inner.find((o) => o.size === own) ?? inner[Math.floor((inner.length - 1) / 2)];
  return [
    { ...first, name: 'Small' },
    { ...middle, name: 'Medium' },
    { ...last, name: 'Large' },
  ];
}

export function scaleFor(presets: Preset[], maxCm: number): SizeScale {
  const fromCm = presets.length ? presets[presets.length - 1].widthCm : 0;
  const toCm = Math.max(fromCm, Math.floor(maxCm / CUSTOM_STEP_CM) * CUSTOM_STEP_CM);
  return { presets, fromCm, toCm, custom: toCm - fromCm >= MIN_CUSTOM_SPAN_CM };
}

/** Where on the track (0 to 100) each preset sits. */
export function presetPos(scale: SizeScale, i: number): number {
  // Each preset sits under the middle of its own button, the buttons sharing the half equally.
  const n = Math.max(1, scale.presets.length);
  const span = scale.custom ? SPLIT : 100;
  return ((i + 0.5) / n) * span;
}

/** The track position of the current choice: a preset by its size, or a custom width. */
export function posOf(scale: SizeScale, choice: { size?: string; customCm?: number | null }): number {
  if (choice.customCm && scale.custom) {
    const t = (choice.customCm - scale.fromCm) / (scale.toCm - scale.fromCm);
    return SPLIT + (100 - SPLIT) * Math.min(1, Math.max(0, t));
  }
  const i = scale.presets.findIndex((p) => p.size === choice.size);
  return i < 0 ? 0 : presetPos(scale, i);
}

export type ScaleChoice = { preset: Preset } | { customCm: number };

/** What a track position means: the nearest preset in the first half, a width in the second. */
export function atPos(scale: SizeScale, pos: number): ScaleChoice {
  const p = Math.min(100, Math.max(0, pos));
  if (scale.custom && p > SPLIT) {
    const cm = roundCm(scale.fromCm + ((p - SPLIT) / (100 - SPLIT)) * (scale.toCm - scale.fromCm));
    if (cm > scale.fromCm) return { customCm: Math.min(cm, scale.toCm) };
  }
  let best = 0;
  for (let i = 1; i < scale.presets.length; i++) {
    if (Math.abs(presetPos(scale, i) - p) < Math.abs(presetPos(scale, best) - p)) best = i;
  }
  return { preset: scale.presets[best] };
}

/** Every stop the arrow keys visit: each preset, then each custom step. */
export function stops(scale: SizeScale): number[] {
  const out = scale.presets.map((_, i) => presetPos(scale, i));
  if (!scale.custom) return out;
  for (let cm = scale.fromCm + CUSTOM_STEP_CM; cm <= scale.toCm; cm += CUSTOM_STEP_CM) {
    out.push(posOf(scale, { customCm: cm }));
  }
  return out;
}

export function roundCm(cm: number): number {
  return Math.round(cm / CUSTOM_STEP_CM) * CUSTOM_STEP_CM;
}

/** A piece made at a chosen width, its height following its own proportions (never skewed). */
export function scaledTo(base: { widthCm: number; heightCm: number }, widthCm: number) {
  return { widthCm, heightCm: Math.round((base.heightCm * widthCm) / base.widthCm) };
}

/** Custom widths in the address: cw=ID:cm|ID:cm. */
export function readCustom(value: string | null): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of (value ?? '').split('|')) {
    const k = e.indexOf(':');
    const cm = Number(e.slice(k + 1));
    if (k > 0 && Number.isFinite(cm) && cm >= CUSTOM_MIN_CM) out.set(e.slice(0, k), Math.round(cm));
  }
  return out;
}

export function writeCustom(m: Map<string, number>, keep: string[]): string {
  return [...m].filter(([id]) => keep.includes(id)).map(([id, cm]) => `${id}:${cm}`).join('|');
}
