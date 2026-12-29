import { useEffect, useState } from 'react';

import { cleanPieceStory, previewedStory, type PublicPieceStory } from '../utils/pieceStories';

/**
 * The story Adrian gave one work in Studio, or null while it loads, when there
 * is none, and when it cannot be read: the page is whole without it.
 */
export function usePieceStory(workId: string): PublicPieceStory | null {
  const [story, setStory] = useState<PublicPieceStory | null>(null);
  useEffect(() => {
    let current = true;
    if (!workId) { setStory(null); return undefined; }
    const tried = previewedStory(workId);
    setStory(tried);
    if (!tried) {
      fetch(`/api/piece-stories?work=${encodeURIComponent(workId)}`, { headers: { Accept: 'application/json' } })
        .then((res) => (res.ok ? res.json() : null))
        .then((body) => {
          const checked = body?.story ? cleanPieceStory(body.story) : null;
          if (current && checked && 'value' in checked && checked.value.id === workId) setStory(checked.value);
        })
        .catch(() => undefined);
    }
    return () => { current = false; };
  }, [workId]);
  return story;
}
