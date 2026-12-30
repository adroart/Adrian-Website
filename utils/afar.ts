/**
 * The works that once took words from anyone, wherever they were. For two
 * days the opening asked it of Metamorphosis; Adrian took that away on 30
 * December 2026: "This is done in person, not on the site" (G88). Nothing new
 * is taken this way. What was left then is kept, and stays marked "from
 * afar", so it is never mistaken for words left in front of the piece (G63).
 */
export const AFAR_WORKS: readonly string[] = ['SIG-112'];

export function hasWordsFromAfar(key: string): boolean {
  return AFAR_WORKS.includes(key);
}
