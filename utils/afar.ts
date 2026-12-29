/**
 * The works whose light takes words from anyone, wherever they are, with no
 * account (Adrian, 28 December 2026, asked for "an invitation for
 * participation" on the opening). Everywhere else a guest feeds a piece only
 * while standing with it (G63). Words left here are marked "from afar", so
 * they are never mistaken for words left in front of the piece.
 */
export const AFAR_WORKS: readonly string[] = ['SIG-112'];

export function takesWordsFromAfar(key: string): boolean {
  return AFAR_WORKS.includes(key);
}
