/**
 * The dream fire: the machinery behind "spreading a dream" (canon/rulings.md
 * G35). Adrian, 16 December 2026: "It's like feeding a galactic fire. You are
 * putting your words and dreams into this fire of consciousness, of what you
 * love and sharing it with the community."
 *
 * Words burst apart from where they were written, gather back together, and
 * travel into one shared fire, which flares as it takes them and leaves
 * sparks. Pure and deterministic (seeded), so it can be tested and any look,
 * 2D or 3D, can be laid over it: a renderer only reads `seeds`, `sparks` and
 * `heat`.
 *
 * Never a count: the fire's heat rises with what it is fed and settles back
 * to a resting glow; nobody sees how many words went in (G20, A13).
 */

export type FireLook = 'fire' | 'galaxy' | 'seed';

export const FIRE_LOOKS: ReadonlyArray<{ value: FireLook; label: string }> = [
  { value: 'fire', label: 'fire' },
  { value: 'galaxy', label: 'galaxy' },
  { value: 'seed', label: 'seed' },
];

export function isFireLook(value: unknown): value is FireLook {
  return FIRE_LOOKS.some((l) => l.value === value);
}

export type SeedPhase = 'burst' | 'gather' | 'travel';

export type Seed = {
  id: number;
  word: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** where the word sits in its own sentence, once gathered */
  homeX: number;
  homeY: number;
  phase: SeedPhase;
  /** seconds spent in this phase */
  t: number;
  /** its own turn around the fire on the way in */
  spin: number;
  /** 1 for a visitor's own words, lower for words drifting in from the wall */
  strength: number;
};

export type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number };

export type FireState = {
  seeds: Seed[];
  sparks: Spark[];
  /** 0 to 1: the fire's brightness, soft-capped, settling to REST */
  heat: number;
  time: number;
  nextId: number;
  rng: () => number;
};

export const REST = 0.28;
const BURST = 0.55;
const GATHER = 0.9;
const TRAVEL = 2.4;
const MAX_SPARKS = 420;

/** A small seeded random, so a fire is the same every time for the same seed. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createFire(seed = 7): FireState {
  return { seeds: [], sparks: [], heat: REST, time: 0, nextId: 1, rng: seeded(seed) };
}

/** The words of a dream as they will travel, longest first trimmed to a fair handful. */
export function wordsToFeed(text: string, max = 24): string[] {
  return text.split(/\s+/).map((w) => w.trim()).filter(Boolean).slice(0, max);
}

/**
 * Feed words into the fire from a point (the place they were written, in the
 * same units as the canvas). Each word bursts outward, gathers back into its
 * line, then travels into the fire.
 */
export function feed(state: FireState, text: string, origin: { x: number; y: number }, strength = 1, lineWidth = 320): void {
  const words = wordsToFeed(text);
  if (!words.length) return;
  const per = Math.max(1, Math.ceil(Math.sqrt(words.length * 1.6)));
  const stepX = lineWidth / per;
  words.forEach((word, i) => {
    const row = Math.floor(i / per);
    const col = i % per;
    const homeX = origin.x - lineWidth / 2 + stepX * (col + 0.5);
    const homeY = origin.y + row * 26;
    const a = state.rng() * Math.PI * 2;
    const speed = 140 + state.rng() * 220;
    state.seeds.push({
      id: state.nextId++,
      word,
      x: homeX,
      y: homeY,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      homeX,
      homeY,
      phase: 'burst',
      t: -i * 0.03,
      spin: (state.rng() < 0.5 ? -1 : 1) * (0.6 + state.rng() * 0.8),
      strength,
    });
  });
}

/** Where the fire burns in a canvas of this size. */
export function fireCentre(width: number, height: number): { x: number; y: number } {
  return { x: width / 2, y: height * 0.58 };
}

function ease(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
}

function addSparks(state: FireState, x: number, y: number, n: number, look: FireLook): void {
  for (let i = 0; i < n && state.sparks.length < MAX_SPARKS; i += 1) {
    const a = state.rng() * Math.PI * 2;
    const s = 30 + state.rng() * 120;
    const max = 1.2 + state.rng() * 2.2;
    state.sparks.push({
      x, y,
      vx: Math.cos(a) * s * (look === 'fire' ? 0.5 : 1),
      vy: look === 'fire' ? -Math.abs(Math.sin(a) * s) - 40 : Math.sin(a) * s,
      life: max, max,
    });
  }
}

/** Advance the fire by `dt` seconds in a canvas of `width` by `height`. */
export function step(state: FireState, dt: number, look: FireLook, width: number, height: number): void {
  const d = Math.min(dt, 0.05);
  state.time += d;
  const c = fireCentre(width, height);
  const kept: Seed[] = [];
  for (const seed of state.seeds) {
    seed.t += d;
    if (seed.phase === 'burst') {
      if (seed.t > 0) {
        seed.x += seed.vx * d;
        seed.y += seed.vy * d;
        seed.vx *= 1 - 2.6 * d;
        seed.vy *= 1 - 2.6 * d;
      }
      if (seed.t >= BURST) { seed.phase = 'gather'; seed.t = 0; }
      kept.push(seed);
      continue;
    }
    if (seed.phase === 'gather') {
      const k = ease(seed.t / GATHER);
      seed.x += (seed.homeX - seed.x) * Math.min(1, k * 0.35 + d * 6);
      seed.y += (seed.homeY - seed.y) * Math.min(1, k * 0.35 + d * 6);
      if (seed.t >= GATHER) {
        seed.phase = 'travel';
        seed.t = 0;
        seed.homeX = seed.x;
        seed.homeY = seed.y;
      }
      kept.push(seed);
      continue;
    }
    // travel: into the fire, turning round it as it goes
    const k = ease(seed.t / TRAVEL);
    const dx0 = seed.homeX - c.x;
    const dy0 = seed.homeY - c.y;
    const r0 = Math.hypot(dx0, dy0);
    const a0 = Math.atan2(dy0, dx0);
    const turns = look === 'galaxy' ? 1.6 : look === 'seed' ? 0.15 : 0.5;
    const r = r0 * (1 - k);
    const a = a0 + seed.spin * turns * Math.PI * k;
    seed.x = c.x + Math.cos(a) * r;
    seed.y = c.y + Math.sin(a) * r - (look === 'fire' ? Math.sin(k * Math.PI) * 40 : 0);
    if (seed.t >= TRAVEL) {
      addSparks(state, c.x, c.y, Math.round(6 + 10 * seed.strength), look);
      // soft cap: each word brings the fire part of the way to full, never past it
      state.heat = 1 - (1 - state.heat) * (1 - 0.06 * seed.strength);
      continue;
    }
    kept.push(seed);
  }
  state.seeds = kept;

  const sparks: Spark[] = [];
  for (const s of state.sparks) {
    s.life -= d;
    if (s.life <= 0) continue;
    if (look === 'galaxy') {
      // sparks settle into orbit
      const dx = s.x - c.x;
      const dy = s.y - c.y;
      const r = Math.max(8, Math.hypot(dx, dy));
      s.vx += (-dy / r) * 40 * d - (dx / r) * 12 * d;
      s.vy += (dx / r) * 40 * d - (dy / r) * 12 * d;
    } else if (look === 'fire') {
      s.vy -= 30 * d;
      s.vx += (Math.sin(state.time * 3 + s.y * 0.05) * 20) * d;
    } else {
      s.vx *= 1 - 1.5 * d;
      s.vy *= 1 - 1.5 * d;
    }
    s.x += s.vx * d;
    s.y += s.vy * d;
    sparks.push(s);
  }
  state.sparks = sparks;

  // the fire settles back to its resting glow
  state.heat = REST + (state.heat - REST) * Math.exp(-d / 9);
}

/** True while anything is still moving toward the fire. */
export function isFeeding(state: FireState): boolean {
  return state.seeds.length > 0;
}
