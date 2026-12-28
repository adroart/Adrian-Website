/**
 * The three ways into Adrian's work: the art, the cards and the tea. One home
 * for the words and addresses, so every page that joins them says the same.
 *
 * Nothing here is newly written. Each line already stands on the live site:
 * the art from the home page (data/v2/openingWords.ts), the cards from
 * the cards' directory page (its own address on the live site), the tea from "The Way of Tea" in
 * data/mockData.ts.
 */
import { OPENING_COLLECTION } from './openingWords';

export type WholeDoor = { id: 'art' | 'cards' | 'tea'; name: string; line: string; go: string; to: string; away?: boolean };

export const WHOLE_DOORS: readonly WholeDoor[] = [
  { id: 'art', name: OPENING_COLLECTION.eyebrow, line: 'Some you hang on the wall. Some you wear. Some you sit with. Some you walk into.', go: OPENING_COLLECTION.go, to: '/creations' },
  { id: 'cards', name: 'Universal Language', line: 'Each card carries a single multi-dimensional wooden sculpture.', go: 'mandalacodes.com', to: 'https://mandalacodes.com', away: true },
  { id: 'tea', name: 'The Way of Tea', line: 'Two practices that had always been connected. Now, through Teajia, I share this culture globally.', go: 'teajia.com', to: 'https://www.teajia.com', away: true },
];
