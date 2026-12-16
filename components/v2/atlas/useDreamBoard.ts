import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import type { CollectorFieldState } from '../../../utils/collectorField';
import {
  buildBoard,
  groupOptions,
  placeOptions,
  questionOptions,
  isBoardSort,
  isBoardStatus,
  kinOf,
  narrowBoard,
  threadWord,
  type BoardCard,
  type BoardDensity,
  type BoardQuery,
  type BoardSort,
  type BoardStatus,
  type Kin,
} from '../../../utils/dreamBoard';
import { SAMPLE_WALL, fetchDreamsWall, type WallEntry } from '../../../utils/dreamsWall';
import { isPreview } from '../foundation/isPreview';
import { loadCollectorField } from '../foundation/useAtlasField';

/** The address of the opened piece: `/atlas?light=<card key>`. */
export const OPEN_PARAM = 'light';
/** The board's narrowing lives in the address too, as on Adrian's Mandala Codes wall. */
const PARAM = { group: 'lk', status: 'ls', search: 'lq', sort: 'lo', word: 'lw', question: 'la', place: 'lp' } as const;
/** Which face of the board: the dreams, the art, or the people (the trial's three tabs). */
export type BoardView = 'dreams' | 'art' | 'people';
const VIEW_PARAM = 'lv';
const VIEWS: readonly BoardView[] = ['dreams', 'art', 'people'];
/** The piece a visitor said is theirs, kept on this device only, to find the people close to it. */
const YOURS_KEY = 'ar-yours';
/** Enough pages to hold every shining word for years; a wall beyond this pages on. */
const MAX_PAGES = 20;

async function loadAllWords(): Promise<WallEntry[]> {
  const all: WallEntry[] = [];
  let before: string | null = null;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const result = await fetchDreamsWall(before);
    all.push(...result.entries.filter((e) => !all.some((have) => have.id === e.id)));
    if (!result.next) break;
    before = result.next;
  }
  return all;
}

export type DreamBoardState = {
  status: 'loading' | 'ready';
  /** every card, before narrowing */
  cards: BoardCard[];
  /** the cards the visitor is looking at, narrowed and ordered */
  visible: BoardCard[];
  /** true when the preview shows placeholder words because nothing shines yet */
  sample: boolean;
  /** true when the words could not be read */
  wordsUnavailable: boolean;
  query: BoardQuery;
  view: BoardView;
  setView: (v: BoardView) => void;
  /** the questions and cities the words hold, for the two choosers */
  questions: string[];
  places: string[];
  /** the piece the visitor says is theirs, and the people closest to it */
  yours: BoardCard | null;
  setYours: (key: string | null) => void;
  setQuery: (next: Partial<BoardQuery>) => void;
  clear: () => void;
  groups: Array<{ value: string; label: string; count: number }>;
  density: BoardDensity;
  setDensity: (d: BoardDensity) => void;
  openKey: string | null;
  /** the opened piece's kin, each with why it is connected */
  kin: Kin[];
  open: (key: string) => void;
  followWord: (word: string) => void;
  close: () => void;
  step: (dir: 1 | -1) => void;
};

/**
 * The machinery of the dream board, with no look of its own: every piece and
 * its words, the narrowing and ordering a visitor chooses, how close they
 * stand, and which piece is open. Every choice lives in the address, so a
 * narrowed board or an opened piece can be shared and the back button works.
 */
export function useDreamBoard(): DreamBoardState {
  const preview = isPreview();
  const [params, setParams] = useSearchParams();
  const [words, setWords] = useState<WallEntry[] | null>(null);
  const [wordsUnavailable, setWordsUnavailable] = useState(false);
  const [field, setField] = useState<CollectorFieldState | null>(null);
  const [fieldLoaded, setFieldLoaded] = useState(false);
  const [density, setDensity] = useState<BoardDensity>('mid');

  useEffect(() => {
    let current = true;
    loadAllWords()
      .then((all) => current && setWords(all))
      .catch(() => {
        if (!current) return;
        setWords([]);
        setWordsUnavailable(true);
      });
    loadCollectorField().then((state) => {
      if (!current) return;
      setField(state);
      setFieldLoaded(true);
    });
    return () => {
      current = false;
    };
  }, []);

  const status: DreamBoardState['status'] = words !== null && fieldLoaded ? 'ready' : 'loading';
  const sample = preview && words !== null && words.length === 0;
  const cards = useMemo(
    () => buildBoard(FULL_ARCHIVE, field, sample ? SAMPLE_WALL : words ?? []),
    [field, words, sample],
  );

  const groups = useMemo(() => groupOptions(cards), [cards]);
  const rawGroup = params.get(PARAM.group);
  const rawStatus = params.get(PARAM.status);
  const rawSort = params.get(PARAM.sort);
  const query: BoardQuery = {
    group: rawGroup && groups.some((g) => g.value === rawGroup) ? rawGroup : 'all',
    status: isBoardStatus(rawStatus) ? (rawStatus as BoardStatus | 'all') : 'all',
    search: params.get(PARAM.search) ?? '',
    sort: isBoardSort(rawSort) ? (rawSort as BoardSort) : 'dreams',
    word: threadWord(params.get(PARAM.word) ?? '') ?? undefined,
    question: params.get(PARAM.question) || undefined,
    place: params.get(PARAM.place) || undefined,
  };
  const rawView = params.get(VIEW_PARAM) as BoardView | null;
  const view: BoardView = rawView && VIEWS.includes(rawView) ? rawView : 'dreams';
  const questions = useMemo(() => questionOptions(cards), [cards]);
  const places = useMemo(() => placeOptions(cards), [cards]);
  const [yoursKey, setYoursKey] = useState<string | null>(() => {
    try { return typeof localStorage === 'undefined' ? null : localStorage.getItem(YOURS_KEY); } catch { return null; }
  });
  const yours = yoursKey ? cards.find((c) => c.key === yoursKey) ?? null : null;
  const setYours = useCallback((key: string | null) => {
    setYoursKey(key);
    try {
      if (key) localStorage.setItem(YOURS_KEY, key);
      else localStorage.removeItem(YOURS_KEY);
    } catch { /* a private window keeps it for this visit only */ }
  }, []);
  const visible = useMemo(
    () => narrowBoard(cards, query),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cards, query.group, query.status, query.search, query.sort, query.word, query.question, query.place],
  );

  const edit = useCallback((change: (p: URLSearchParams) => void, replace = true) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      change(next);
      return next;
    }, { replace, preventScrollReset: true });
  }, [setParams]);

  const setQuery = useCallback((next: Partial<BoardQuery>) => edit((p) => {
    const put = (key: string, value: string | undefined, empty: string) => {
      if (value === undefined) return;
      if (value === empty) p.delete(key);
      else p.set(key, value);
    };
    put(PARAM.group, next.group, 'all');
    put(PARAM.status, next.status, 'all');
    put(PARAM.search, next.search, '');
    put(PARAM.sort, next.sort, 'dreams');
    if ('question' in next) { if (next.question) p.set(PARAM.question, next.question); else p.delete(PARAM.question); }
    if ('place' in next) { if (next.place) p.set(PARAM.place, next.place); else p.delete(PARAM.place); }
    if ('word' in next) {
      const w = next.word ? threadWord(next.word) : null;
      if (w) p.set(PARAM.word, w);
      else p.delete(PARAM.word);
    }
  }), [edit]);

  const setView = useCallback((v: BoardView) => edit((p) => {
    if (v === 'dreams') p.delete(VIEW_PARAM);
    else p.set(VIEW_PARAM, v);
    p.delete(OPEN_PARAM);
  }), [edit]);

  const clear = useCallback(() => edit((p) => {
    for (const key of Object.values(PARAM)) p.delete(key);
  }), [edit]);

  const openParam = params.get(OPEN_PARAM);
  // An opened piece may be named by its card key, by its public code alone, or by its work id.
  const openKey = openParam
    ? (cards.find((c) => c.key === openParam || c.publicCode === openParam)
      // A link from a piece page or a tapped light names the work itself (journeys J5, J6).
      // A work may be several cards; the one holding words opens first.
      ?? cards.filter((c) => c.artworkId === openParam)
        .sort((a, b) => Number(Boolean(b.dream || b.answers.length)) - Number(Boolean(a.dream || a.answers.length)))[0])?.key ?? null
    : null;

  const kin = useMemo(() => {
    const card = openKey ? cards.find((c) => c.key === openKey) : undefined;
    return card ? kinOf(card, cards) : [];
  }, [openKey, cards]);

  const open = useCallback((key: string) => edit((p) => p.set(OPEN_PARAM, key), false), [edit]);
  /** Follow a word thread: close the opened piece and gather every piece whose words carry it, in one step. */
  const followWord = useCallback((word: string) => {
    const w = threadWord(word);
    if (!w) return;
    edit((p) => {
      p.set(PARAM.word, w);
      p.delete(OPEN_PARAM);
    }, false);
  }, [edit]);
  const close = useCallback(() => edit((p) => p.delete(OPEN_PARAM), false), [edit]);
  const step = useCallback((dir: 1 | -1) => {
    const index = visible.findIndex((c) => c.key === openKey);
    const next = index >= 0 ? visible[index + dir] : undefined;
    if (next) edit((p) => p.set(OPEN_PARAM, next.key));
  }, [visible, openKey, edit]);

  return {
    status, cards, visible, sample, wordsUnavailable, query, view, setView, questions, places, yours, setYours,
    setQuery, clear, groups,
    density, setDensity, openKey, kin, open, followWord, close, step,
  };
}
