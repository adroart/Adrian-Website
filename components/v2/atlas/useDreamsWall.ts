import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import {
  SAMPLE_WALL,
  fetchDreamsWall,
  fetchPieceShine,
  pieceKey,
  shineFromEntries,
  type PieceShine,
  type WallEntry,
} from '../../../utils/dreamsWall';
import { isPreview } from '../foundation/isPreview';

/** The search parameter that names the opened piece, so an opened piece has an address. */
export const OPEN_PARAM = 'light';

export type DreamsWallState = {
  status: 'loading' | 'ready' | 'unavailable';
  entries: readonly WallEntry[];
  /** true when the preview is showing placeholder words because nothing shines yet */
  sample: boolean;
  hasMore: boolean;
  loadMore: () => void;
  /** the opened piece, its key, and how to open and close one */
  openKey: string | null;
  opened: PieceShine | null;
  open: (entry: Pick<WallEntry, 'publicCode' | 'artworkId'>) => void;
  close: () => void;
};

/**
 * The machinery of the dreams wall, with no look of its own: what is on the
 * wall, paging, and which piece is open. Any wall design (a grid, a column, a
 * slow drift) reads this and nothing else, so changing the look never touches
 * the data. The opened piece lives in the address (`?light=AR-XXXXXXXX`), so
 * the globe, a link or the back button can open and close it too.
 */
export function useDreamsWall(): DreamsWallState {
  const preview = isPreview();
  const [params, setParams] = useSearchParams();
  const [entries, setEntries] = useState<WallEntry[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [status, setStatus] = useState<DreamsWallState['status']>('loading');
  const [fetched, setFetched] = useState<PieceShine | null>(null);

  useEffect(() => {
    let current = true;
    fetchDreamsWall()
      .then((page) => {
        if (!current) return;
        setEntries(page.entries);
        setNext(page.next);
        setStatus('ready');
      })
      .catch(() => {
        if (current) setStatus('unavailable');
      });
    return () => {
      current = false;
    };
  }, []);

  const sample = preview && status !== 'loading' && entries.length === 0;
  const shown: readonly WallEntry[] = sample ? SAMPLE_WALL : entries;

  const loadMore = useCallback(() => {
    if (!next) return;
    const cursor = next;
    setNext(null);
    fetchDreamsWall(cursor)
      .then((page) => {
        setEntries((have) => [...have, ...page.entries.filter((e) => !have.some((h) => h.id === e.id))]);
        setNext(page.next);
      })
      .catch(() => setNext(cursor));
  }, [next]);

  const openKey = params.get(OPEN_PARAM);

  // A real piece is read whole from the server, so an opened piece shows every
  // answer that shines from it, not only those on the loaded pages.
  useEffect(() => {
    setFetched(null);
    if (!openKey || openKey.startsWith('artwork:')) return;
    let current = true;
    fetchPieceShine(openKey).then((piece) => {
      if (current) setFetched(piece);
    }).catch(() => undefined);
    return () => {
      current = false;
    };
  }, [openKey]);

  const opened = useMemo(
    () => (openKey ? fetched ?? shineFromEntries(shown, openKey) : null),
    [openKey, fetched, shown],
  );

  const open = useCallback((entry: Pick<WallEntry, 'publicCode' | 'artworkId'>) => {
    setParams((p) => {
      const out = new URLSearchParams(p);
      out.set(OPEN_PARAM, pieceKey(entry));
      return out;
    }, { preventScrollReset: true });
  }, [setParams]);

  const close = useCallback(() => {
    setParams((p) => {
      const out = new URLSearchParams(p);
      out.delete(OPEN_PARAM);
      return out;
    }, { preventScrollReset: true });
  }, [setParams]);

  return { status, entries: shown, sample, hasMore: Boolean(next), loadMore, openKey, opened, open, close };
}
