import { FULL_ARCHIVE } from '../mockData';
import type { Artwork } from '../../types';

/**
 * Three pieces before all of them (canon A47). The heading and the three words are Adrian's own, from what he
 * wrote beside Metamorphosis (openingWords.ts): "Give it space and you will feel it. A shift, curiosity, wonder."
 *
 * Which piece stands for which word is Claude's choice until he swaps them: change an id here and nothing else.
 */
export const THREE_HEADING = 'Give it space and you will feel it.';
export const THREE_WAYS: ReadonlyArray<{ word: string; workId: string }> = [
  { word: 'A shift', workId: 'SIG-112' },
  // Light moves over this one as you move (P56), so the first screen of the works already answers the visitor.
  { word: 'Curiosity', workId: 'SIG-105' },
  { word: 'Wonder', workId: 'MAN-004' },
];
/** PROPOSED, not yet approved by him. */
export const THREE_ALL = 'Or see every work';

export const threeWays = (archive: readonly Artwork[] = FULL_ARCHIVE): Array<{ word: string; art: Artwork }> =>
  THREE_WAYS.flatMap(({ word, workId }) => {
    const art = archive.find((a) => a.id === workId);
    return art ? [{ word, art }] : [];
  });
