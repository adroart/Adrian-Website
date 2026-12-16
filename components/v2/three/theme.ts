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
  /** Wood tones by depth, as #rrggbb, back to front, when colours is 'palette'. */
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
  /** Camera field of view, degrees. */
  fov: number;
  /** A slight turn toward the pointer on desktop, in degrees. */
  parallax: number;
}

export const DEFAULT_THEME: TakeApartTheme = {
  colours: 'palette',
  palette: ['#2a1d14', '#5b3a22', '#7a4e2c', '#9a6a3a', '#b9884f', '#d8b277'],
  edge: '#1a100a',
  roughness: 0.78,
  key: 2.4,
  fill: 0.55,
  shadows: true,
  openDepth: 1.1,
  fov: 30,
  parallax: 4,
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
