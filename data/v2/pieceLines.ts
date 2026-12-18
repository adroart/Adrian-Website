/**
 * Adrian's own words under a piece, in large type (Adrian, 23:51 16 December
 * 2026: "a cool effect for me to have a few different words or no words at
 * all"). Only his words, word for word: nothing here is ever generated.
 *
 *   lines: zero to three short lines. An empty list is his choice of silence:
 *          the art leads straight into its description.
 *   intro: his paragraph introducing a Universal Language piece's card and
 *          the deck on Mandala Codes. Absent until he writes it.
 *
 * A piece with no entry shows its own story's line, and nothing large when it
 * has only a series or studio story (one sentence on 64 pages is not an effect).
 */
export interface PieceLines {
  lines: string[];
  intro?: string;
}

export const PIECE_LINES: Record<string, PieceLines> = {};
