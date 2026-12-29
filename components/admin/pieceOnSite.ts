import { FULL_ARCHIVE } from '../../data/mockData';
import { isEmptyStory, type PieceStory } from '../../utils/pieceStories';

export interface PieceOnSite {
  shown: boolean;
  story: 'told' | 'saved' | 'none';
  status: string;
  note: string;
}

/** What a work's record says about the website: is it there, is its story told, and what is still missing. */
export function describeOnSite(shown: boolean, kept: PieceStory | undefined): PieceOnSite {
  const story = !kept || isEmptyStory(kept) ? 'none' : kept.shown ? 'told' : 'saved';
  const missing = story === 'told' && kept
    ? [!kept.words && 'your words', !kept.voice && 'your voice', !kept.film && 'a film'].filter((one): one is string => !!one)
    : [];
  return {
    shown,
    story,
    status: !shown ? 'Not among your works yet' : { told: 'Among your works, with its story', saved: 'Among your works. Its story is saved, not shown', none: 'Among your works, without its story' }[story],
    note: missing.length ? `Its story can still have ${missing.join(' or ')}.` : story === 'none' ? 'Your words, your voice, a film or a writing. One is enough.' : '',
  };
}

/** null when it cannot be read: the record is whole without it. */
export async function pieceOnSite(artworkId: string): Promise<PieceOnSite | null> {
  try {
    const response = await fetch('/api/admin/piece-stories', { credentials: 'include', cache: 'no-store' });
    const data = await response.json();
    if (!response.ok || !Array.isArray(data?.stories)) return null;
    return describeOnSite(FULL_ARCHIVE.some((art) => art.id === artworkId), (data.stories as PieceStory[]).find((one) => one.id === artworkId));
  } catch {
    return null;
  }
}
