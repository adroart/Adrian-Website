/**
 * How the take-apart looks, kept apart from how it works, so Adrian's taste
 * calls change values here and never the engine. Every value is a placeholder
 * until he picks (canon/rulings.md: human in the loop for visual taste).
 */
export interface TakeApartTheme {
  /**
   * Sheet colours, back board first. 'source' uses the colours of the drawing
   * itself; 'palette' uses the v2 wood tones below.
   */
  colours: 'source' | 'palette';
  /**
   * Wood tones by depth, back to front, when colours is 'palette'. Any CSS
   * colour; `var(--name)` reads the page's own token (src/master.css).
   */
  palette: string[];
  /** The cut edge: burned wood. */
  edge: string;
  /** Roughness of the faces, 0 polished to 1 matte. */
  roughness: number;
  /** Strength of the key light from the upper left, and the soft fill. */
  key: number;
  fill: number;
  /** Soft shadows between the sheets on the full tier. */
  shadows: boolean;
  /** How deep the stack opens, as a share of the width. */
  openDepth: number;
  /** How far the open stack turns, degrees: x tips it, y swings it to the side. */
  turnX: number;
  turnY: number;
  /** 0 the sheets move as one; toward 1 they seat one after another, back first (explode.ts). */
  stagger: number;
  /** How present the other sheets stay when one is brought forward; 0 shows it alone. */
  dim: number;
  /** How far a sheet brought forward leaves the stack, as a share of the width; 0 leaves it in its place. */
  forward: number;
  /** Camera field of view, degrees. */
  fov: number;
  /** A slight turn toward the pointer on desktop, in degrees. */
  parallax: number;
  /** With the photo skin, how dark the cut edges are against the face, 0 black to 1 the same. */
  skinEdge: number;
  /** Wood grain on every sheet, 0 none to 1 strong. Only when there is no photo skin. */
  grain: number;
  /** Spacing of the grain lines, in mm. */
  grainMm: number;
  /** The wall the piece settles onto in the scroll journey, and the light that wakes it. */
  wall: string;
  wallLight: string;
  /** How bright the wall gets at the end, and the halo around the piece. */
  wallBright: number;
  halo: number;
}

export const DEFAULT_THEME: TakeApartTheme = {
  colours: 'palette',
  palette: [1, 2, 3, 4, 5, 6].map((i) => `var(--color-v2-sheet-${i})`),
  edge: 'var(--color-v2-sheet-edge)',
  roughness: 0.78,
  key: 2.8,
  fill: 0.55,
  shadows: true,
  // Placeholder look, not yet picked by Adrian (the movement itself is P17,
  // the scroll journey). A frontal three-quarter view with the
  // sheets fanned along the viewing axis; change these values, not the engine.
  openDepth: 0.6,
  turnX: 8,
  turnY: 18,
  stagger: 0,
  dim: 0.22,
  forward: 0.2,
  fov: 30,
  parallax: 4,
  skinEdge: 0.5,
  grain: 0.55,
  grainMm: 9,
  wall: 'var(--color-v2-wall)',
  wallLight: 'var(--color-v2-wall-light)',
  wallBright: 3.2,
  halo: 0.55,
};

/** A theme with some values changed. */
export function theme(overrides: Partial<TakeApartTheme> = {}): TakeApartTheme {
  return { ...DEFAULT_THEME, ...overrides };
}

/** The colour of sheet i of n under a theme, with the drawing's own fill as the source option. */
export function sheetColour(t: TakeApartTheme, i: number, n: number, sourceFill?: string): string {
  if (t.colours === 'source' && sourceFill) return sourceFill;
  const p = t.palette;
  if (n <= 1) return p[p.length - 1];
  return p[Math.round((i / (n - 1)) * (p.length - 1))];
}

/** A theme colour as the page resolves it: `var(--name)` reads the token from `el`. */
export function resolveColour(el: Element, value: string): string {
  const m = value.match(/^var\((--[\w-]+)\)$/);
  if (!m) return value;
  const v = getComputedStyle(el).getPropertyValue(m[1]).trim();
  return v || 'gray';
}
