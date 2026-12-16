import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import {
  SORT_OPTIONS,
  STATUS_OPTIONS,
  coordinates,
  statusLine,
  threadWord,
  type BoardCard,
  type BoardDensity,
  type BoardSort,
  type BoardStatus,
  type Kin,
} from '../../../utils/dreamBoard';
import { piecePath } from '../../../utils/pieceSlug';
import { LINK_PLACE, linkLabel, type Signature } from '../../../utils/sharedLinks';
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
  near: 'grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3 gap-x-8 gap-y-10',
  mid: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-x-6 gap-y-6',
  far: 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3',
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

const Card: React.FC<{ card: BoardCard; far: boolean; near: boolean; leaving: boolean; kin: Kin | null; onOpen: () => void }> = ({ card, far, near, leaving, kin, onOpen }) => {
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
        className="group relative w-full flex flex-col items-center gap-2 text-center outline-none"
      >
        <span className="relative w-full aspect-square">
          {words && (
            /* A piece that holds words has a light behind it: a glow,
               brightest at its centre and fading out, never a badge. */
            <span
              aria-hidden
              className="v2-held-glow pointer-events-none absolute -inset-[14%] rounded-full blur-2xl transition-opacity duration-500 opacity-80 group-hover:opacity-100"
            />
          )}
          <span
            className={`absolute inset-0 overflow-hidden bg-v2-raised transition-[transform,box-shadow] duration-500 group-hover:-translate-y-1 group-focus-visible:-translate-y-1 v2-lift ${kin ? 'ring-1 ring-v2-brass' : ''}`}
          >
            {art?.coverImage && (
              <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="tile" />
            )}
          </span>
        </span>
        {!far && (
          /* The title waits until it is wanted: always at "near", on hover or focus otherwise. */
          <span
            className={`block w-full font-body text-sm text-v2-ink truncate transition-opacity duration-300 ${near ? '' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'}`}
          >
            {card.title}
            {kin && <span className="block v2-data text-v2-ink-muted truncate">{kin.bonds[0]}</span>}
          </span>
        )}
      </button>
    </li>
  );
};

/* ─── A piece holding words: its dream at full length ───────────────────── */

/**
 * The place line: where the piece is on the planet, at city level, only where
 * its caretaker chose to show it (G41, A3). A small light marks it, never an icon.
 */
const PlaceLine: React.FC<{ card: BoardCard; onGlobe?: () => void }> = ({ card, onGlobe }) => {
  if (!card.place) return <p className="v2-data text-v2-ink-muted">{statusLine(card)}</p>;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 v2-data text-v2-ink-muted" data-place>
      <span aria-hidden className="v2-place-light" />
      <span>{card.place.city}, {card.place.country}</span>
      <span aria-hidden>·</span>
      <span className="tabular-nums">{coordinates(card.place)}</span>
      {onGlobe && <><span aria-hidden>·</span><button type="button" className="v2-link normal-case tracking-normal font-body text-sm" onClick={onGlobe}>on the globe</button></>}
    </p>
  );
};

/**
 * Who wrote it, in their own words: the name they signed with and the links
 * they chose to share (Adrian, 16 December: "a place that people can
 * connect. They can share who they are... they can have their Instagram").
 * Only ever under a signed dream; the server sends nothing else.
 */
const Signer: React.FC<{ signer: Signature; large?: boolean }> = ({ signer, large = false }) => (
  <div className="flex flex-col gap-1" data-signer>
    <p className={`font-body italic text-v2-ink-muted ${large ? 'text-lg' : ''}`} data-record-signature={large || undefined}>{signer.name}</p>
    {signer.links.length > 0 && (
      <ul className="flex flex-wrap gap-x-4 gap-y-1" aria-label={`Where to find ${signer.name}`} data-signer-links>
        {signer.links.map((link) => (
          <li key={link.url}>
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
              title={LINK_PLACE[link.kind]}
              aria-label={`${signer.name} on ${LINK_PLACE[link.kind]}: ${linkLabel(link)}`}
              className="v2-link font-body text-sm"
              data-signer-link={link.kind}
            >
              {linkLabel(link)}
            </a>
          </li>
        ))}
      </ul>
    )}
  </div>
);

/**
 * Dreams are never one line (G41): each piece that holds words is set as a
 * readable entry, its art beside the whole of its dream, signed where its
 * writer signed, and tied to where it lives. A piece holding only garden
 * answers shows its first answer with the question it answers.
 */
const DreamEntry: React.FC<{ card: BoardCard; leaving: boolean; kin: Kin | null; onOpen: () => void; onGlobe: () => void }> = ({ card, leaving, kin, onOpen, onGlobe }) => {
  const art = archiveById.get(card.artworkId);
  const lead = card.dream ? { question: null as string | null, body: card.dream } : card.answers[0] ?? null;
  const more = card.dream ? card.answers.length : Math.max(0, card.answers.length - 1);
  return (
    <li
      data-flipkey={card.key}
      data-board-card={card.status}
      data-holds-words="true"
      data-dream-entry={card.key}
      data-kin={kin ? kin.bonds[0] : undefined}
      className={`break-inside-avoid mb-10 transition-[opacity,transform] duration-300 ease-in ${leaving ? 'opacity-0 translate-y-6' : ''}`}
    >
      <article className={`flex flex-col gap-5 ${kin ? 'border-l border-v2-brass pl-5' : ''}`}>
        <button type="button" onClick={onOpen} aria-label={`Open ${card.title}, it holds a dream`} className="group flex items-end gap-4 text-left">
          <span className="relative block size-24 sm:size-28 shrink-0">
            <span
              aria-hidden
              className="v2-held-glow pointer-events-none absolute -inset-[18%] rounded-full blur-xl opacity-70 group-hover:opacity-100 transition-opacity"
            />
            <span className="absolute inset-0 overflow-hidden bg-v2-raised v2-lift">
              {art?.coverImage && <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="tile" />}
            </span>
          </span>
          <span className="min-w-0 pb-1">
            <span className="block font-body text-base text-v2-ink group-hover:text-v2-title transition-colors">{card.title}</span>
            {kin && <span className="block v2-data text-v2-ink-muted">{kin.bonds[0]}</span>}
          </span>
        </button>
        {lead && (
          <div className="flex flex-col gap-3">
            {lead.question && <p className="v2-data text-v2-ink-muted">{lead.question}</p>}
            <p className="v2-reading text-v2-ink whitespace-pre-line" data-entry-words>{lead.body}</p>
            {card.dream && card.signedBy && <Signer signer={card.signedBy} />}
          </div>
        )}
        <div className="flex flex-col gap-2">
          <PlaceLine card={card} onGlobe={card.place ? onGlobe : undefined} />
          {more > 0 && (
            <button type="button" onClick={onOpen} className="self-start v2-link font-body text-sm">
              read what else lives with it
            </button>
          )}
        </div>
      </article>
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
            {card.place && <p className="v2-data text-v2-ink-muted tabular-nums" data-record-place>{card.place.country} · {coordinates(card.place)}</p>}
          </div>
          <button type="button" className="v2-word shrink-0" onClick={() => setFace(face === 'words' ? 'art' : 'words')}>
            {face === 'words' ? 'show art' : 'show words'}
          </button>
        </div>

        <div className="relative flex-1 min-h-0 overflow-y-auto px-5 md:px-8 pb-6">
          {face === 'words' ? (
            <div className="flex flex-col md:flex-row gap-6 md:gap-8" data-record-face="words">
              {art?.coverImage && (
                /* The art leads: beside the words on a wide screen, above them on a phone. */
                <button
                  type="button"
                  onClick={() => setFace('art')}
                  aria-label={`See ${card.title} larger`}
                  className="relative shrink-0 w-2/3 max-w-60 md:w-2/5 md:max-w-none aspect-square self-start overflow-hidden bg-v2-raised v2-lift"
                >
                  <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="tile" />
                </button>
              )}
              <div className="flex flex-col gap-6 min-w-0 flex-1">
              {card.dream ? (
                <div className="flex flex-col gap-3">
                  <GatherWords
                    key={card.key}
                    text={card.dream}
                    onWord={onWord}
                    threadOf={threadWord}
                    className="font-body text-xl md:text-2xl leading-relaxed text-v2-title whitespace-pre-line"
                  />
                  {card.signedBy && <Signer signer={card.signedBy} large />}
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
              <p className="v2-data text-v2-ink-muted">Connected pieces, and the people who hold them</p>
              <ul className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                {kin.map(({ card: other, bonds }) => {
                  const otherArt = archiveById.get(other.artworkId);
                  return (
                    <li key={other.key}>
                      <button
                        type="button"
                        onClick={() => onOpenKin(other.key)}
                        data-kin-link={other.key}
                        aria-label={`${other.title}, ${bonds.join(', ')}`}
                        className="group/kin w-full flex flex-col gap-1.5 text-left"
                      >
                        <span className="relative block w-full aspect-square overflow-hidden bg-v2-raised ring-1 ring-v2-line group-hover/kin:ring-v2-brass transition-shadow">
                          {otherArt?.coverImage && (
                            <ArtImage publicId={otherArt.coverImage} alt={altFor(otherArt)} variant="tile" />
                          )}
                        </span>
                        {other.signedBy && <span className="block font-body italic text-sm text-v2-ink truncate" data-kin-signer>{other.signedBy.name}</span>}
                        <span className="block v2-data text-v2-ink-muted truncate">{bonds[0]}</span>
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

const DreamBoard: React.FC<{ board: DreamBoardState; onGlobe: (card: BoardCard) => void }> = ({ board, onGlobe }) => {
  const reduced = useReducedMotion();
  const list = useRef<HTMLUListElement>(null);
  const { shown, leaving } = useDroppingList(board.visible, reduced);
  useGridFlip(list, reduced);
  const wordsList = useRef<HTMLUListElement>(null);
  useGridFlip(wordsList, reduced);
  const wordsShown = shown.filter(holdsWords);
  const restShown = shown.filter((c) => !holdsWords(c));
  const renderRecord = (card: BoardCard, span: string) => (
    <Record
      key="__record"
      card={card}
      span={span}
      sample={board.sample}
      kin={board.kin}
      onOpenKin={board.open}
      onWord={board.followWord}
      hasPrev={openIndex > 0}
      hasNext={openIndex < board.visible.length - 1}
      onStep={board.step}
      onClose={board.close}
      onGlobe={() => onGlobe(card)}
    />
  );
  const [typed, setTyped] = useState(board.query.search);
  const [refining, setRefining] = useState(Boolean(board.query.search) || board.query.status !== 'all' || board.query.sort !== 'dreams');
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
      <header className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3">
        <h2 id="board-heading" className="v2-heading">The dreams</h2>
        {/* One quiet line of choices: the kinds, how close you stand, and the rest folded under "refine". */}
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2" data-board-controls>
          <div className="flex flex-wrap gap-x-4 gap-y-2" role="group" aria-label="Kind">
            {board.groups.map((g) => (
              <button
                key={g.value}
                type="button"
                className="v2-word text-xs"
                aria-pressed={board.query.group === g.value}
                onClick={() => board.setQuery({ group: g.value })}
              >
                {g.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2" role="group" aria-label="How close you stand">
            {(['near', 'mid', 'far'] as const).map((d) => (
              <button
                key={d}
                type="button"
                aria-label={`Stand ${d}`}
                aria-pressed={board.density === d}
                onClick={() => board.setDensity(d)}
                className="group/stand grid place-items-center size-6"
              >
                <span
                  aria-hidden
                  className={`block rounded-full bg-v2-ink transition-opacity ${board.density === d ? 'opacity-100' : 'opacity-35 group-hover/stand:opacity-70'} ${d === 'near' ? 'size-3' : d === 'mid' ? 'size-2' : 'size-1'}`}
                />
              </button>
            ))}
          </div>
          <button type="button" className="v2-word text-xs" aria-expanded={refining} onClick={() => setRefining(!refining)}>refine</button>
        </div>
      </header>
      {board.sample && <HonestLabel kind="placeholder">Sample words on the preview, not anyone's dream</HonestLabel>}
      {board.wordsUnavailable && !board.sample && <p className="v2-data text-v2-ink-muted">The dreams could not be read right now.</p>}

      {refining && (
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3" data-board-refine>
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
        </div>
      )}

      {narrowed && (
        <p className="v2-data text-v2-ink-muted" data-board-tally>
          {board.visible.length} of {board.cards.length}
          {board.query.word && (
            <> · <span data-board-thread={board.query.word}>carrying "{board.query.word}"</span>{' '}
              <button type="button" className="v2-link" onClick={() => board.setQuery({ word: undefined })}>let go of the word</button>
            </>
          )}
          {' · '}<button type="button" className="v2-link" onClick={() => { setTyped(''); board.clear(); }}>show every piece</button>
        </p>
      )}

      {board.status === 'loading' && board.cards.length === 0 ? null : (
        <>
          {wordsShown.length > 0 && (
            /* the pieces holding words, read at full length in calm columns */
            <ul ref={wordsList} className="columns-1 md:columns-2 xl:columns-3 gap-12" data-board-words>
              {wordsShown.map((card) => (card.key === board.openKey && openIndex >= 0 ? renderRecord(card, 'mb-10 block [column-span:all]') : (
                <DreamEntry key={card.key} card={card} leaving={leaving.has(card.key)} kin={kinByKey.get(card.key) ?? null} onOpen={() => board.open(card.key)} onGlobe={() => onGlobe(card)} />
              )))}
            </ul>
          )}
          {restShown.length > 0 && (
            <ul ref={list} className={`grid grid-flow-dense ${GRID[board.density]}`} data-board-list>
              {restShown.map((card) => (card.key === board.openKey && openIndex >= 0 ? renderRecord(card, RECORD_SPAN[board.density]) : (
                <Card key={card.key} card={card} far={far} near={board.density === 'near'} leaving={leaving.has(card.key)} kin={kinByKey.get(card.key) ?? null} onOpen={() => board.open(card.key)} />
              )))}
            </ul>
          )}
        </>
      )}
    </section>
  );
};

export default DreamBoard;
