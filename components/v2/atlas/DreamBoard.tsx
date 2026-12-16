import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import {
  SORT_OPTIONS,
  STATUS_OPTIONS,
  statusLine,
  threadWord,
  type BoardCard,
  type BoardDensity,
  type BoardSort,
  type BoardStatus,
  type Kin,
} from '../../../utils/dreamBoard';
import { piecePath } from '../../../utils/pieceSlug';
import ArtImage from '../../ArtImage';
import HonestLabel from '../foundation/HonestLabel';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { altFor } from '../workDisplay';
import GatherWords from './GatherWords';
import type { DreamBoardState } from './useDreamBoard';

/*
 * The dream board on the v2 Atlas, after Adrian's own board ("The wall" on
 * the Mandala Codes Atlas): pieces first, every piece a card in calm columns
 * and rows; narrow by kind, status and words, order it, stand near or far.
 * Narrowing lets the other cards drop away and the rest come together.
 * Opening a card grows it in place into the piece's record, with two faces,
 * its words and its art, and the words of its dream gather into the sentence.
 *
 * PLACEHOLDER LOOK. Everything shown comes from useDreamBoard and
 * utils/dreamBoard.ts; a new look is a new view of the same state.
 */

const archiveById = new Map(FULL_ARCHIVE.map((art) => [art.id, art]));

const GRID: Record<BoardDensity, string> = {
  near: 'grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3',
  mid: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5',
  far: 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8',
};

const RECORD_SPAN: Record<BoardDensity, string> = {
  near: 'col-span-1 min-[420px]:col-span-2 min-[420px]:row-span-2',
  mid: 'col-span-2 row-span-2 sm:col-span-3 sm:row-span-3',
  far: 'col-span-3 row-span-3 sm:col-span-4 sm:row-span-4',
};

/** Where "its page" goes: the original's own page, else the work's page. */
export function pagePath(card: Pick<BoardCard, 'publicCode' | 'artworkId'>): string | null {
  if (card.publicCode) return `/works/${card.publicCode}`;
  const art = archiveById.get(card.artworkId);
  return art ? piecePath(art) : null;
}

function holdsWords(card: BoardCard): boolean {
  return Boolean(card.dream) || card.answers.length > 0;
}

/* ─── Cards slide to their new places, never teleport (Adrian's wall) ───── */
function useGridFlip(list: React.RefObject<HTMLUListElement | null>, reduced: boolean) {
  const prev = useRef(new Map<string, { left: number; top: number }>());
  useLayoutEffect(() => {
    const ul = list.current;
    if (!ul) return;
    const next = new Map<string, { left: number; top: number }>();
    for (const child of Array.from(ul.children) as HTMLElement[]) {
      const key = child.dataset.flipkey;
      if (!key) continue;
      const pos = { left: child.offsetLeft, top: child.offsetTop };
      next.set(key, pos);
      const was = prev.current.get(key);
      if (reduced || key === '__record' || !was || typeof child.animate !== 'function') continue;
      const dx = was.left - pos.left;
      const dy = was.top - pos.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      child.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
        duration: 520, easing: 'cubic-bezier(.3,.1,.16,1)',
      });
    }
    prev.current = next;
  });
}

/**
 * The cards on the board as the visitor narrows it: cards that no longer
 * match first drop away, then are taken out, and the ones that stay come
 * together (the flip above). Under reduced motion the change is immediate.
 */
function useDroppingList(visible: BoardCard[], reduced: boolean): { shown: BoardCard[]; leaving: Set<string> } {
  const [shown, setShown] = useState(visible);
  const [leaving, setLeaving] = useState<Set<string>>(new Set());
  useEffect(() => {
    const keep = new Set(visible.map((c) => c.key));
    const going = shown.filter((c) => !keep.has(c.key));
    if (reduced || going.length === 0) {
      setShown(visible);
      setLeaving(new Set());
      return;
    }
    setLeaving(new Set(going.map((c) => c.key)));
    const t = setTimeout(() => {
      setShown(visible);
      setLeaving(new Set());
    }, 340);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, reduced]);
  return { shown, leaving };
}

/* ─── One card ──────────────────────────────────────────────────────────── */

const Card: React.FC<{ card: BoardCard; far: boolean; leaving: boolean; kin: Kin | null; onOpen: () => void }> = ({ card, far, leaving, kin, onOpen }) => {
  const art = archiveById.get(card.artworkId);
  const words = holdsWords(card);
  return (
    <li
      data-flipkey={card.key}
      data-board-card={card.status}
      data-holds-words={words || undefined}
      data-kin={kin ? kin.bonds[0] : undefined}
      className={`transition-[opacity,transform] duration-300 ease-in ${leaving ? 'opacity-0 translate-y-6 scale-95' : ''}`}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open ${card.title}${words ? ', it holds a dream' : ''}`}
        className={`group relative w-full aspect-[3/4] flex flex-col overflow-hidden border bg-v2-raised text-left transition-colors ${kin ? 'border-v2-brass' : 'border-v2-line hover:border-v2-line-strong'}`}
      >
        {words && (
          /* A piece that holds words glows softly from within (the dot is a
             glow, brightest at its centre and fading out). */
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 z-10"
            style={{ background: 'radial-gradient(60% 50% at 50% 40%, rgba(212,172,104,0.22), transparent 70%)' }}
          />
        )}
        <span className="relative w-full aspect-square shrink-0 bg-v2-ground">
          {art?.coverImage && (
            <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="tile" />
          )}
        </span>
        <span className="flex-1 min-h-0 px-3 flex flex-col justify-center text-center border-t border-v2-line">
          <span className={`block font-body text-v2-ink truncate ${far ? 'text-xs' : 'text-sm'}`}>{card.title}</span>
          {!far && <span className="block v2-data text-v2-ink-muted truncate">{kin ? kin.bonds[0] : statusLine(card)}</span>}
        </span>
      </button>
    </li>
  );
};

/* ─── The record, grown in place ────────────────────────────────────────── */

const Record: React.FC<{
  card: BoardCard;
  span: string;
  sample: boolean;
  kin: Kin[];
  onOpenKin: (key: string) => void;
  onWord: (word: string) => void;
  hasPrev: boolean;
  hasNext: boolean;
  onStep: (dir: 1 | -1) => void;
  onClose: () => void;
  onGlobe: () => void;
}> = ({ card, span, sample, kin, onOpenKin, onWord, hasPrev, hasNext, onStep, onClose, onGlobe }) => {
  const art = archiveById.get(card.artworkId);
  const [face, setFace] = useState<'words' | 'art'>(holdsWords(card) ? 'words' : 'art');
  const panel = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const href = sample ? null : pagePath(card);
  const facts = [card.light ? `Light ${card.light}` : null, statusLine(card)].filter(Boolean).join(' · ');
  const details = [card.code ? `Universal Language ${card.code}` : card.group, card.year, card.dimensions, card.material].filter(Boolean).join(' · ');

  // Words can arrive after the record opens (an opened link loads before the
  // wall does): turn to the words face when they do.
  const hasWords = holdsWords(card);
  useEffect(() => setFace(hasWords ? 'words' : 'art'), [card.key, hasWords]);

  useLayoutEffect(() => {
    // Start at its top, held clear of the menu bar by scroll-margin (scroll-mt below).
    panel.current?.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
    panel.current?.focus({ preventScroll: true });
  }, [card.key, reduced]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') onStep(1);
      else if (e.key === 'ArrowLeft') onStep(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, onStep]);

  return (
    <li data-flipkey="__record" className={span}>
      <div
        ref={panel}
        tabIndex={-1}
        role="region"
        aria-label={`The record of ${card.title}`}
        data-board-record={card.key}
        className="relative w-full h-full min-h-[28rem] flex flex-col border border-v2-line-strong bg-v2-ground outline-none scroll-mt-24"
      >
        <div className="flex items-start justify-between gap-4 px-5 md:px-8 pt-5 pb-3">
          <div className="min-w-0">
            <h3 className="v2-heading truncate">{card.title}</h3>
            {facts && <p className="v2-data text-v2-ink-muted">{facts}</p>}
            {details && <p className="v2-data text-v2-ink-muted" data-record-details>{details}</p>}
          </div>
          <button type="button" className="v2-word shrink-0" onClick={() => setFace(face === 'words' ? 'art' : 'words')}>
            {face === 'words' ? 'show art' : 'show words'}
          </button>
        </div>

        <div className="relative flex-1 min-h-0 overflow-y-auto px-5 md:px-8 pb-6">
          {face === 'words' ? (
            <div className="flex flex-col gap-6" data-record-face="words">
              {card.dream ? (
                <div className="flex flex-col gap-3">
                  <GatherWords
                    key={card.key}
                    text={card.dream}
                    onWord={onWord}
                    threadOf={threadWord}
                    className="font-body text-2xl md:text-4xl leading-snug text-v2-title whitespace-pre-line"
                  />
                  {card.signedBy && <p className="font-body italic text-v2-ink-muted" data-record-signature>{card.signedBy.name}</p>}
                </div>
              ) : (
                <p className="font-body text-lg text-v2-ink-muted">{card.status === 'at-studio' ? 'At the studio in Bali, waiting for its caretaker.' : 'Waiting for a dream.'}</p>
              )}
              {card.answers.length > 0 && (
                <ul className="flex flex-col gap-5 border-t border-v2-line pt-5" data-record-answers>
                  {card.answers.map((answer) => (
                    <li key={answer.id} className="flex flex-col gap-1">
                      {answer.question && <span className="v2-data text-v2-ink-muted">{answer.question}</span>}
                      <GatherWords as="span" still text={answer.body} onWord={onWord} threadOf={threadWord} className="font-body text-lg leading-snug text-v2-ink whitespace-pre-line" />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3 h-full" data-record-face="art">
              {art?.coverImage && (
                <div className="flex-1 min-h-0 bg-v2-raised [&>div]:h-full">
                  <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="product" className="w-full h-full object-contain" />
                </div>
              )}
            </div>
          )}
          {kin.length > 0 && (
            <div className="mt-6 border-t border-v2-line pt-4 flex flex-col gap-3" data-record-kin>
              <p className="v2-data text-v2-ink-muted">Connected pieces</p>
              <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {kin.map(({ card: other, bonds }) => {
                  const otherArt = archiveById.get(other.artworkId);
                  return (
                    <li key={other.key}>
                      <button
                        type="button"
                        onClick={() => onOpenKin(other.key)}
                        data-kin-link={other.key}
                        className="w-full flex items-center gap-3 text-left border border-v2-line hover:border-v2-brass p-2"
                      >
                        <span className="relative size-12 shrink-0 overflow-hidden bg-v2-raised">
                          {otherArt?.coverImage && (
                            <ArtImage publicId={otherArt.coverImage} alt={altFor(otherArt)} variant="tile" />
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-body text-sm text-v2-ink truncate">{other.title}</span>
                          <span className="block v2-data text-v2-ink-muted truncate">{bonds.join(' · ')}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-v2-line px-3 md:px-5 h-14 flex items-center gap-4">
          <button type="button" className="v2-word" disabled={!hasPrev} onClick={() => onStep(-1)} aria-label="The piece before">before</button>
          <span className="mx-auto flex items-center gap-6">
            {card.city && <button type="button" className="v2-link font-body text-sm" onClick={onGlobe}>on the globe</button>}
            {href && <Link to={href} className="v2-link font-body text-sm">its page</Link>}
            <button type="button" className="v2-word" onClick={onClose}>close</button>
          </span>
          <button type="button" className="v2-word" disabled={!hasNext} onClick={() => onStep(1)} aria-label="The piece after">after</button>
        </div>
      </div>
    </li>
  );
};

/* ─── The board ─────────────────────────────────────────────────────────── */

const DreamBoard: React.FC<{ board: DreamBoardState; onGlobe: () => void }> = ({ board, onGlobe }) => {
  const reduced = useReducedMotion();
  const list = useRef<HTMLUListElement>(null);
  const { shown, leaving } = useDroppingList(board.visible, reduced);
  useGridFlip(list, reduced);
  const [typed, setTyped] = useState(board.query.search);
  useEffect(() => {
    if (typed === board.query.search) return;
    const t = setTimeout(() => board.setQuery({ search: typed }), 180);
    return () => clearTimeout(t);
  }, [typed]); // eslint-disable-line react-hooks/exhaustive-deps

  const kinByKey = new Map(board.kin.map((k) => [k.card.key, k]));
  const openIndex = board.openKey ? board.visible.findIndex((c) => c.key === board.openKey) : -1;
  const far = board.density === 'far';
  const narrowed = board.query.group !== 'all' || board.query.status !== 'all' || board.query.search.trim() !== '' || Boolean(board.query.word);

  return (
    <section aria-labelledby="board-heading" className="flex flex-col gap-6" data-v2="dream-board">
      <header className="flex flex-col gap-2">
        <h2 id="board-heading" className="v2-heading">The dreams</h2>
        <p className="font-body text-base text-v2-ink-muted max-w-[62ch]">
          Every piece in the Resonant Grid, and what its caretakers chose to let shine. Open a piece to read its dream; touch a word in it to gather every piece whose words carry it.
        </p>
        {board.sample && <HonestLabel kind="placeholder">Sample words on the preview, not anyone's dream</HonestLabel>}
        {board.wordsUnavailable && !board.sample && <p className="v2-data text-v2-ink-muted">The dreams could not be read right now.</p>}
      </header>

      <div className="flex flex-col gap-4" data-board-controls>
        <div className="flex flex-wrap gap-x-5 gap-y-2" role="group" aria-label="Kind">
          {board.groups.map((g) => (
            <button
              key={g.value}
              type="button"
              className="v2-word text-xs"
              aria-pressed={board.query.group === g.value}
              onClick={() => board.setQuery({ group: g.value })}
            >
              {g.label} <span className="text-v2-ink-muted">{g.count}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <label className="flex flex-col gap-1">
            <span className="v2-data text-v2-ink-muted">Words</span>
            <input
              type="search"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="a title, a city, a dream"
              className="bg-transparent border-b border-v2-line focus:border-v2-brass outline-none font-body text-v2-ink py-1 w-56"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="v2-data text-v2-ink-muted">Status</span>
            <select
              value={board.query.status}
              onChange={(e) => board.setQuery({ status: e.target.value as BoardStatus | 'all' })}
              className="bg-v2-ground border-b border-v2-line font-body text-v2-ink py-1"
            >
              {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="v2-data text-v2-ink-muted">Order</span>
            <select
              value={board.query.sort}
              onChange={(e) => board.setQuery({ sort: e.target.value as BoardSort })}
              className="bg-v2-ground border-b border-v2-line font-body text-v2-ink py-1"
            >
              {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
          <div className="flex items-center gap-3 ml-auto" role="group" aria-label="How close you stand">
            <span className="v2-data text-v2-ink-muted">Stand</span>
            {(['near', 'mid', 'far'] as const).map((d) => (
              <button key={d} type="button" className="v2-word text-xs" aria-pressed={board.density === d} onClick={() => board.setDensity(d)}>{d}</button>
            ))}
          </div>
        </div>
        <p className="v2-data text-v2-ink-muted" data-board-tally>
          {board.visible.length === board.cards.length ? `${board.cards.length} pieces` : `${board.visible.length} of ${board.cards.length} pieces`}
          {board.query.word && (
            <> · <span data-board-thread={board.query.word}>carrying "{board.query.word}"</span>{' '}
              <button type="button" className="v2-link" onClick={() => board.setQuery({ word: undefined })}>let go of the word</button>
            </>
          )}
          {narrowed && <> · <button type="button" className="v2-link" onClick={() => { setTyped(''); board.clear(); }}>show every piece</button></>}
        </p>
      </div>

      {board.status === 'loading' && board.cards.length === 0 ? null : (
        <ul ref={list} className={`grid grid-flow-dense gap-4 ${GRID[board.density]}`} data-board-list>
          {shown.map((card) => (card.key === board.openKey && openIndex >= 0 ? (
            <Record
              key="__record"
              card={card}
              span={RECORD_SPAN[board.density]}
              sample={board.sample}
              kin={board.kin}
              onOpenKin={board.open}
              onWord={board.followWord}
              hasPrev={openIndex > 0}
              hasNext={openIndex < board.visible.length - 1}
              onStep={board.step}
              onClose={board.close}
              onGlobe={onGlobe}
            />
          ) : (
            <Card key={card.key} card={card} far={far} leaving={leaving.has(card.key)} kin={kinByKey.get(card.key) ?? null} onOpen={() => board.open(card.key)} />
          )))}
        </ul>
      )}
    </section>
  );
};

export default DreamBoard;
