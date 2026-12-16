import type { WorkExperience } from '../../../data/v2/experience';

/**
 * The view row of the piece page (spaces.md section 4): FRONT · SIDE · CLOSE ·
 * SCALE · BACK, plus IN USE for objects and WORN for worn pieces. Each word
 * shows only when its photograph exists. Front is the catalogue photograph, so
 * it always exists. On the v2 preview the five words show with placeholders
 * naming the creation list item that unlocks each.
 */
export const VIEW_WORDS = [
  { value: 'front', label: 'Front' },
  { value: 'side', label: 'Side' },
  { value: 'close', label: 'Close' },
  { value: 'scale', label: 'Scale' },
  { value: 'back', label: 'Back' },
  { value: 'in-use', label: 'In use' },
  { value: 'worn', label: 'Worn' },
] as const;

export type PieceView = (typeof VIEW_WORDS)[number]['value'];

/** The five words every piece can grow into. In use and Worn appear only with a real photograph. */
const CORE: ReadonlySet<PieceView> = new Set(['front', 'side', 'close', 'scale', 'back']);

export function hasView(view: PieceView, exp: WorkExperience | undefined): boolean {
  switch (view) {
    case 'front': return true;
    case 'side': return !!exp?.views?.side;
    case 'close': return (exp?.closeups?.length ?? 0) > 0;
    case 'scale': return !!exp?.views?.scale;
    case 'back': return !!exp?.views?.back;
    case 'in-use': return !!exp?.views?.inUse;
    case 'worn': return !!exp?.views?.worn;
    default: return false;
  }
}

/**
 * The words in the row. Live: only views with a photograph, and no row at all
 * when Front is the only one. Preview: the five core words, plus any real
 * In use or Worn.
 */
export function viewWords(exp: WorkExperience | undefined, preview: boolean) {
  const words = VIEW_WORDS.filter((v) => hasView(v.value, exp) || (preview && CORE.has(v.value)));
  return words.length > 1 ? words : [];
}

/** Reads ?view=. Anything else, including a view this piece does not have, is Front. */
export function parseView(value: string | null, words: ReadonlyArray<{ value: PieceView }>): PieceView {
  return words.some((w) => w.value === value) ? (value as PieceView) : 'front';
}
