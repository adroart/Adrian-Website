import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import {
  SORT_OPTIONS,
  kinOf,
  leadWords,
  wordsWithQuestions,
  STATUS_OPTIONS,
  statusLine,
  threadWord,
  type BoardCard,
  type BoardDensity,
  type BoardSort,
  type BoardStatus,
  type Kin,
} from '../../../utils/dreamBoard';
import { KIND_OPTIONS, claimName, numberText, type PieceKind, type SizeBand } from '../../../utils/arrivals';
import { SIZE_LABELS } from '../collection/filters';
import { GRID_EMBER_GLOW } from '../../../utils/resonantGrid';
import { piecePath } from '../../../utils/pieceSlug';
import { whenSaid } from '../../../utils/pieceWall';
import { PieceRoom } from '../wall/GuestBook';
import { bookKeyOf } from './AtlasBook';
import { publicVenueFor } from '../../../data/v2/globe/venues';
import { LINK_PLACE, linkLabel, type Signature } from '../../../utils/sharedLinks';
import ArtImage from '../../ArtImage';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { altFor } from '../workDisplay';
import PiecePlaces from '../foundation/PiecePlaces';
import GatherWords from './GatherWords';
import { AddedList } from '../words/Added';
import type { BoardView, DreamBoardState } from './useDreamBoard';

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

/** The keeper's own photograph of the piece where it lives (G83), whole, at its own proportions. */
const KeeperPhoto: React.FC<{ card: BoardCard; className?: string }> = ({ card, className = 'w-full h-full' }) => (
  <img src={card.photo!} alt={`${card.title}, photographed by its keeper`} loading="lazy" className={`${className} object-contain`} data-keeper-photo />
);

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
          {(words || card.glow > GRID_EMBER_GLOW) && (
            /* A piece that holds words has a light behind it: a glow,
               brightest at its centre and fading out, never a badge. */
            <span
              aria-hidden
              className="v2-held-glow pointer-events-none absolute -inset-[14%] rounded-full blur-2xl transition-opacity duration-500 group-hover:opacity-100"
              style={{ opacity: Math.max(0.35, card.glow) }}
              data-card-glow={card.glow}
            />
          )}
          <span
            className={`absolute inset-0 overflow-hidden bg-v2-raised transition-[transform,box-shadow] duration-500 group-hover:-translate-y-1 group-focus-visible:-translate-y-1 v2-lift ${kin ? 'ring-1 ring-v2-brass' : ''}`}
          >
            {card.photo ? <KeeperPhoto card={card} /> : art?.coverImage && (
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
 * Who wrote it, in their own words: the name they signed with and the links
 * they chose to share (Adrian, 16 December: "a place that people can
 * connect. They can share who they are... they can have their Instagram").
 * Only ever under a signed dream; the server sends nothing else.
 */
const Signer: React.FC<{ signer: Signature; large?: boolean }> = ({ signer, large = false }) => (
  <div className="flex flex-col gap-1" data-signer>
    <p className="flex flex-wrap items-baseline gap-x-2">
      <span className={`font-body italic text-v2-ink-muted ${large ? 'text-lg' : ''}`} data-record-signature={large || undefined}>{signer.name}</span>
      {signer.tag && <span className="font-body text-sm text-v2-ink-muted" data-signer-tag>@{signer.tag}</span>}
    </p>
    {signer.about && <p className="font-body text-v2-ink" data-signer-about>{signer.about}</p>}
    {signer.openTo && <p className="font-body italic text-v2-ink-muted" data-signer-open>{signer.openTo}</p>}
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
 * Sample words on the preview carry a small stamp (Adrian, 12:48 16 December:
 * "Just put a little stamp on them that says sample, we're gonna keep it there
 * until we start actually placing them"). No line of text over the board.
 */
const SampleStamp: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span className={`v2-sample-stamp ${className}`} data-sample-stamp>Sample</span>
);

/* ─── Dreams: a dark glass card for each piece holding words ─────────────────── */

/**
 * The trial's dream card (Adrian chose the trial's desktop on 16 December,
 * canon/blueprint/one-site-picks.md), on dark glass in front of its own piece
 * since 23 December (G69, in place of craft paper): the question it
 * answers and the words at reading size, cut softly at its foot, opening to
 * the whole record, signed at its foot by who wrote it and where; who they
 * are, their links and the piece open inside the record. Dreams are
 * never one line (G41): the card shows as much as it holds, the record all.
 */
const DreamCard: React.FC<{
  card: BoardCard;
  question?: string;
  leaving: boolean;
  kin: Kin | null;
  onOpen: () => void;
  onHot: () => void;
  sample?: boolean;
}> = ({ card, question, leaving, kin, onOpen, onHot, sample = false }) => {
  const lead = leadWords(card, question);
  const count = wordsWithQuestions(card).length;
  const who = card.signedBy?.name;
  const art = archiveById.get(card.artworkId);
  const where = card.place ? card.place.city : null;
  return (
    <li
      data-flipkey={card.key}
      data-board-card={card.status}
      data-holds-words="true"
      data-dream-entry={card.key}
      data-kin={kin ? kin.bonds[0] : undefined}
      onPointerEnter={onHot}
      onFocus={onHot}
      className={`flex flex-col transition-[opacity,transform] duration-300 ease-in ${leaving ? 'opacity-0 translate-y-6' : ''}`}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Read the words in ${card.title}`}
        className={`v2-dream-card group ${kin ? 'v2-dream-card-kin' : ''}`}
      >
        {card.photo ? <span className="v2-room" aria-hidden="true" data-piece-room><img src={card.photo} alt="" loading="lazy" /></span> : art && <PieceRoom art={art} width={800} />}
        <span className="v2-glass v2-dream-glass">
        {lead && (
          <>
            <span className={`v2-dream-card-label ${sample ? 'pr-20' : ''}`}>{lead.question}</span>
            <span className="v2-dream-card-words" data-entry-words>{lead.body}</span>
          </>
        )}
        {sample && <SampleStamp className="absolute top-3 right-3" />}
        {/* The person is inside the words, signed at their foot like a letter
            (Adrian, 12:34 16 December: "The person is connected to the words...
            The words should touch and move you. So you want to find out more.").
            Who they are, their links and the piece open with the record. */}
        {card.light ? <span data-card-number data-legacy={card.legacy || undefined} className="v2-claim">{card.legacy ? claimName(card.light) : numberText(card.light)}</span> : null}
        <span className="v2-dream-card-sign" data-dream-sign>
          {who ?? 'Someone'}{where ? `, ${where}` : ''}
        </span>
        <span className="v2-dream-card-more">{count > 1 ? `All ${count} answers` : 'Read on'}</span>
        </span>
      </button>
      {kin && <span className="mt-1 v2-data text-v2-brass">{kin.bonds[0]}</span>}
    </li>
  );
};

/* ─── People: who holds the pieces, as much as each chose to share ──────── */

/**
 * One person (G42): their piece, their name, where, what they do and what
 * they are open to, and their links, all only as far as they ticked. A writer
 * who stayed unnamed is shown as such, with the way to their words.
 */
const PersonRow: React.FC<{
  card: BoardCard;
  bond: string | null;
  leaving: boolean;
  onOpen: () => void;
  onHot: () => void;
  sample?: boolean;
}> = ({ card, bond, leaving, onOpen, onHot, sample = false }) => {
  const art = archiveById.get(card.artworkId);
  const person = card.signedBy;
  const where = card.city ? `${card.city}, with ${card.title}` : `With ${card.title}`;
  return (
    <li
      data-flipkey={card.key}
      data-person={card.key}
      data-named={person ? 'true' : undefined}
      onPointerEnter={onHot}
      onFocus={onHot}
      className={`grid grid-cols-[5.75rem_1fr] lg:grid-cols-[7.75rem_1fr] gap-4 lg:gap-6 py-6 border-t border-v2-line items-start transition-opacity duration-300 ${leaving ? 'opacity-0' : ''}`}
    >
      <button type="button" onClick={onOpen} aria-label={`Read the words in ${card.title}`} className="group relative block aspect-square overflow-hidden bg-v2-raised v2-lift">
        {art?.coverImage && <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="tile" />}
      </button>
      <div className="flex flex-col gap-1 min-w-0">
        {sample && <SampleStamp className="self-start" />}
        {bond && <p className="font-body text-v2-brass" data-person-bond>{bond.charAt(0).toUpperCase() + bond.slice(1)}</p>}
        <h3 className="font-display text-xl lg:text-2xl text-v2-title">
          {person ? person.name : 'Someone'}
          {person?.tag && <span className="ml-2 font-body text-base text-v2-brass">@{person.tag}</span>}
        </h3>
        <p className="font-body text-sm text-v2-ink-muted">{where}</p>
        {person ? (
          <>
            {person.about && <p className="font-body text-v2-ink mt-1" data-signer-about>{person.about}</p>}
            {person.openTo && <p className="font-body italic text-v2-ink-muted" data-signer-open>{person.openTo}</p>}
            {person.links.length > 0 && (
              <ul className="flex flex-wrap gap-x-5 gap-y-1 mt-1" aria-label={`Where to find ${person.name}`} data-signer-links>
                {person.links.map((link) => (
                  <li key={link.url}>
                    <a href={link.url} target="_blank" rel="noopener noreferrer nofollow ugc" title={LINK_PLACE[link.kind]} className="v2-link font-body text-sm" data-signer-link={link.kind}>
                      {linkLabel(link)}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" onClick={onOpen} className="self-start mt-2 v2-link font-body text-sm">Read their words</button>
          </>
        ) : (
          <>
            <p className="font-body text-v2-ink-muted mt-1">They share their words here, not their name.</p>
            <button type="button" onClick={onOpen} className="self-start mt-1 v2-link font-body text-sm">Read them</button>
          </>
        )}
      </div>
    </li>
  );
};

/** "Which piece is yours?": choose it from the art, to find the people close to it. */
const PickYours: React.FC<{ cards: BoardCard[]; onPick: (key: string) => void; onClose: () => void }> = ({ cards, onPick, onClose }) => {
  const [typed, setTyped] = useState('');
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => { box.current?.focus(); }, []);
  const t = typed.trim().toLowerCase();
  const list = cards.filter((c) => !t || c.title.toLowerCase().includes(t)).slice(0, 32);
  return (
    <div role="dialog" aria-label="Which piece is yours?" className="border border-v2-line-strong bg-v2-ground p-5 flex flex-col gap-4" data-pick-yours>
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="font-display text-xl text-v2-title">Which piece is yours?</h3>
        <button type="button" className="v2-word text-xs" onClick={onClose}>close</button>
      </div>
      <input ref={box} type="search" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Find it by name" aria-label="Find your piece by name" className="v2-input bg-transparent border-b border-v2-line focus:border-v2-brass outline-none font-body text-v2-ink py-1" />
      <ul className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-2">
        {list.map((c) => {
          const art = archiveById.get(c.artworkId);
          return (
            <li key={c.key}>
              <button type="button" onClick={() => onPick(c.key)} aria-label={c.title} title={c.title} data-pick={c.key} className="block w-full aspect-square overflow-hidden bg-v2-raised ring-1 ring-v2-line hover:ring-v2-brass">
                {art?.coverImage && <ArtImage publicId={art.coverImage} alt="" variant="tile" />}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

/* ─── Inside the record: the caretaker, and the piece's ongoing wall ────── */

/**
 * Who holds the piece, as an interface rather than a line of text (Adrian,
 * 13:03 16 December: "let's make this more of a UI interface that goes inside
 * of there. Why would people want to share this? Maybe they want to be
 * contacted about stuff, followed"). A caretaker who signs opens a door: what
 * they are open to, and the ways to follow or reach them, each a plain button.
 * Only what they ticked shows (collector-screen-wording: "Who you are stays
 * opt-in"); an unsigned writer is said to be so, never guessed at.
 */
const Caretaker: React.FC<{ card: BoardCard }> = ({ card }) => {
  const s = card.signedBy;
  if (!s) {
    return (
      <section className="v2-caretaker" aria-label="Who holds it" data-caretaker="unnamed">
        <p className="v2-dream-card-label m-0">Who holds it</p>
        <p className="font-display text-2xl text-v2-title">Someone{card.place ? ` in ${card.place.city}` : ''}</p>
        <p className="font-body text-sm text-v2-ink-muted">They share their words here, not their name.</p>
      </section>
    );
  }
  return (
    <section className="v2-caretaker" aria-label={`${s.name}, who holds it`} data-caretaker="signed" data-signer>
      <p className="v2-dream-card-label m-0">Who holds it</p>
      <div className="flex flex-col gap-0.5">
        <p className="font-display text-2xl text-v2-title" data-record-signature>{s.name}</p>
        <p className="font-body text-sm text-v2-ink-muted">
          {s.tag && <span data-signer-tag>@{s.tag}</span>}
          {s.tag && card.place ? ' · ' : ''}
          {card.place ? `${card.place.city}, ${card.place.country}` : ''}
        </p>
      </div>
      {s.about && <p className="font-body text-v2-ink" data-signer-about>{s.about}</p>}
      {s.openTo && (
        <div className="v2-caretaker-open" data-signer-open-to>
          <p className="v2-dream-card-label m-0">Open to</p>
          <p className="font-body italic text-v2-ink" data-signer-open>{s.openTo}</p>
        </div>
      )}
      {s.links.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={`Where to find ${s.name}`} data-signer-links>
          {s.links.map((link) => (
            <li key={link.url}>
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer nofollow ugc"
                title={linkLabel(link)}
                aria-label={`${s.name} on ${LINK_PLACE[link.kind]}: ${linkLabel(link)}`}
                className="v2-caretaker-action"
                data-signer-link={link.kind}
              >
                {link.kind === 'website' || link.kind === 'other' ? linkLabel(link) : `Follow on ${LINK_PLACE[link.kind]}`}
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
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
  onBook?: () => void;
}> = ({ card, span, sample, kin, onOpenKin, onWord, hasPrev, hasNext, onStep, onClose, onBook }) => {
  const art = archiveById.get(card.artworkId);
  const [face, setFace] = useState<'words' | 'art'>(holdsWords(card) ? 'words' : 'art');
  const panel = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const href = sample ? null : pagePath(card);
  // Where it is, in plain words: no coordinates (Adrian, 12:47: "Where it is? That's good.").
  const facts = [card.light ? claimName(card.light) : null, card.commission ? 'Commission' : null, card.place ? `${card.place.city}, ${card.place.country}` : statusLine(card),
    card.came ? `came to them ${[card.came.when, card.came.where].filter(Boolean).join(', ')}` : null].filter(Boolean).join(' · ');
  const details = [card.code ? `Universal Language ${card.code}` : card.group, card.year, card.dimensions, card.material].filter(Boolean).join(' · ');

  // Words can arrive after the record opens (an opened link loads before the
  // wall does): turn to the words face when they do.
  const hasWords = holdsWords(card);
  useEffect(() => setFace(hasWords ? 'words' : 'art'), [card.key, hasWords]);

  useLayoutEffect(() => {
    // The planet was asked for, or how a fire is fed: leave the page there.
    if (new URLSearchParams(window.location.search).get('face') === 'planet' || window.location.hash === '#feeding') return;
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
        className="v2-record outline-none scroll-mt-40 md:scroll-mt-24"
      >
        {art && <PieceRoom art={art} />}
        <div className="v2-glass v2-record-glass">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-5 md:px-8 pt-5 pb-3">
          <div className="min-w-0 basis-full sm:basis-0 grow">
            <h3 className="v2-heading truncate">{card.title}</h3>
            {((sample && holdsWords(card)) || card.sampleArrival) && <SampleStamp className="mt-2" />}
            {facts && <p className="v2-data text-v2-ink-muted" data-record-place={card.place ? true : undefined}>{facts}</p>}
          </div>
          <button type="button" className="v2-word shrink-0" onClick={() => setFace(face === 'words' ? 'art' : 'words')}>
            {face === 'words' ? 'show art' : 'show words'}
          </button>
        </div>

        <div className="relative flex-1 px-5 md:px-8 pb-8">
          {face === 'words' ? (
            <div className="flex flex-col md:flex-row gap-6 md:gap-10" data-record-face="words">
              {/* The art leads with its caretaker under it; the wall runs on the right
                  (Adrian, 12:47 and 13:03). On a phone they stack: art, caretaker, wall. */}
              <div className="shrink-0 w-full md:w-2/5 flex flex-col gap-5 md:sticky md:top-24 md:self-start" data-record-side>
                {card.photo && <KeeperPhoto card={card} className="w-full max-h-[28rem]" />}
                {!card.photo && art?.coverImage && (
                  <button
                    type="button"
                    onClick={() => setFace('art')}
                    aria-label={`See ${card.title} larger`}
                    className="relative w-2/3 max-w-60 md:w-full md:max-w-none aspect-square overflow-hidden v2-lift"
                  >
                    <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="tile" />
                  </button>
                )}
                <Caretaker card={card} />
              </div>
              <div className="flex flex-col gap-8 min-w-0 flex-1" data-record-wall-words>
                {card.dream ? (
                  <article className="flex flex-col gap-2" data-wall-entry="dream">
                    <p className="v2-dream-card-label">The dream it holds</p>
                    <GatherWords
                      key={card.key}
                      text={card.dream}
                      onWord={onWord}
                      threadOf={threadWord}
                      className="font-body text-xl md:text-2xl leading-relaxed text-v2-title whitespace-pre-line"
                    />
                    <AddedList added={card.dreamAdded} wordsClass="font-body text-lg leading-relaxed text-v2-title whitespace-pre-line" />
                  </article>
                ) : (
                  <p className="font-body text-lg text-v2-ink-muted">{card.status === 'at-studio' ? 'At the studio in Bali, waiting for its keeper.' : 'Waiting for a dream.'}</p>
                )}
                {card.answers.length > 0 && (
                  <ul className="flex flex-col gap-7 border-t border-v2-line pt-6" data-record-answers>
                    {card.answers.map((answer) => (
                      <li key={answer.id} className="flex flex-col gap-1.5" data-wall-entry="answer">
                        <p className="flex flex-wrap items-baseline justify-between gap-x-4">
                          <span className="v2-dream-card-label m-0">{answer.question ?? 'In their own words'}</span>
                          <span className="font-body text-sm italic text-v2-ink-muted">{whenSaid(answer.sharedAt)}</span>
                        </p>
                        <GatherWords as="span" still text={answer.body} onWord={onWord} threadOf={threadWord} className="font-body text-lg leading-relaxed text-v2-ink whitespace-pre-line" />
                        <AddedList added={answer.added} wordsClass="font-body text-lg leading-relaxed text-v2-ink whitespace-pre-line" />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3 h-full" data-record-face="art">
              {card.photo && <KeeperPhoto card={card} className="w-full max-h-[80svh]" />}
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

        {/* A piece standing in public always has its book; a held one shows it once guests have left words in it (G63, G67). */}
        {art && <PiecePlaces art={art} at="dream" lightKey={card.key} bookKey={onBook ? bookKeyOf(card) : null} className="px-5 md:px-8 pb-5" />}
        <div className="shrink-0 border-t border-v2-line px-3 md:px-5 h-14 flex items-center gap-4">
          <button type="button" className="v2-word" disabled={!hasPrev} onClick={() => onStep(-1)} aria-label="The piece before">before</button>
          <span className="mx-auto flex items-center gap-6">
            {href && <Link to={href} className="v2-link font-body text-sm">its page</Link>}
            <button type="button" className="v2-word" onClick={onClose}>close</button>
          </span>
          <button type="button" className="v2-word" disabled={!hasNext} onClick={() => onStep(1)} aria-label="The piece after">after</button>
        </div>
        </div>
      </div>
    </li>
  );
};

/* ─── The board ─────────────────────────────────────────────────────────── */

const VIEW_LABEL: Record<BoardView, string> = { dreams: 'Dreams', art: 'Art', people: 'People' };

/**
 * The dream board after Adrian's round 8 trial (his pick for the desktop,
 * 16 December): the Atlas's own planet stands beside the board and turns to
 * whatever you are reading (through onHot); Dreams, Art and People are three faces of the same pieces;
 * the question, the place and a word narrow all three. On a phone the planet
 * steps aside, the three faces and one "filter" sit in a single bar that stays
 * under the menu, and every piece reads one per row.
 */
const DreamBoard: React.FC<{
  board: DreamBoardState;
  /** "How to feed a piece": the way to the steps under the board */
  onFeed?: () => void;
  /** The piece being read or pointed at, so the planet beside the board turns to it */
  onHot?: (card: BoardCard) => void;
  /** whether a piece's guest book holds words, and opening it over the globe */
  hasBook?: (key: string | null) => boolean;
  onBook?: (key: string) => void;
}> = ({ board, onFeed, onHot, hasBook, onBook }) => {
  const reduced = useReducedMotion();
  const list = useRef<HTMLUListElement>(null);
  const { shown, leaving } = useDroppingList(board.visible, reduced);
  useGridFlip(list, reduced);
  const wordsList = useRef<HTMLUListElement>(null);
  useGridFlip(wordsList, reduced);
  const setHot = (card: BoardCard) => onHot?.(card);
  const [picking, setPicking] = useState(false);
  const view = board.view;
  const wordsShown = shown.filter(holdsWords);

  const bookOf = (card: BoardCard) => {
    const key = bookKeyOf(card);
    return onBook && key && (hasBook?.(key) || publicVenueFor(card.artworkId)) ? () => onBook(key) : undefined;
  };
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
      onBook={bookOf(card)}
    />
  );
  const [typed, setTyped] = useState(board.query.search);
  const [refining, setRefining] = useState(false);
  useEffect(() => {
    if (typed === board.query.search) return;
    const t = setTimeout(() => board.setQuery({ search: typed }), 180);
    return () => clearTimeout(t);
  }, [typed]); // eslint-disable-line react-hooks/exhaustive-deps

  const kinByKey = new Map(board.kin.map((k) => [k.card.key, k]));
  const openIndex = board.openKey ? board.visible.findIndex((c) => c.key === board.openKey) : -1;
  const far = board.density === 'far';
  const narrowed = board.query.group !== 'all' || board.query.status !== 'all' || board.query.search.trim() !== ''
    || Boolean(board.query.word) || Boolean(board.query.question) || Boolean(board.query.place)
    || Boolean(board.query.kind) || Boolean(board.query.size);

  // People: closest to your piece first, each with why; otherwise the named first.
  const people = (() => {
    if (view !== 'people') return [] as Array<{ card: BoardCard; bond: string | null }>;
    if (board.yours) {
      const close = kinOf(board.yours, wordsShown, 999);
      const rank = new Map(close.map((k, i) => [k.card.key, i]));
      const bondOf = new Map(close.map((k) => [k.card.key, k.bonds[0]]));
      return wordsShown.filter((c) => c.key !== board.yours!.key)
        .sort((a, b) => (rank.get(a.key) ?? 999) - (rank.get(b.key) ?? 999))
        .map((card) => ({ card, bond: bondOf.get(card.key) ?? null }));
    }
    return wordsShown.slice().sort((a, b) => Number(Boolean(b.signedBy)) - Number(Boolean(a.signedBy)))
      .map((card) => ({ card, bond: null }));
  })();

  const openCard = openIndex >= 0 ? board.visible[openIndex] : null;
  const openListed = Boolean(openCard) && (view === 'art'
    ? shown.some((c) => c.key === openCard!.key)
    : view === 'people'
      ? people.some((p) => p.card.key === openCard!.key)
      : wordsShown.some((c) => c.key === openCard!.key));
  const filters = (
    <>
      <label className="flex flex-col gap-1 min-w-0">
        <span className="sr-only">Legacy, new, signature or commission</span>
        <select value={board.query.kind ?? 'all'} onChange={(e) => board.setQuery({ kind: e.target.value === 'all' ? undefined : e.target.value as PieceKind })} className="v2-board-select" data-board-kind>
          {KIND_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 min-w-0">
        <span className="sr-only">Size of the piece</span>
        <select value={board.query.size ?? ''} onChange={(e) => board.setQuery({ size: (e.target.value || undefined) as SizeBand | undefined })} className="v2-board-select" data-board-size>
          <option value="">Every size</option>
          {(Object.keys(SIZE_LABELS) as SizeBand[]).map((b) => <option key={b} value={b}>{SIZE_LABELS[b]}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 min-w-0">
        <span className="sr-only">Question</span>
        <select
          value={board.query.question ?? ''}
          onChange={(e) => board.setQuery({ question: e.target.value || undefined })}
          className="v2-board-select"
          data-board-question
        >
          <option value="">Every question</option>
          {board.questions.map((q) => <option key={q} value={q}>{q}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 min-w-0">
        <span className="sr-only">Place</span>
        <select
          value={board.query.place ?? ''}
          onChange={(e) => board.setQuery({ place: e.target.value || undefined })}
          className="v2-board-select"
          data-board-place
        >
          <option value="">Everywhere</option>
          {board.places.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 min-w-0">
        <span className="sr-only">Find a word</span>
        <input
          type="search"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="Find a word"
          className="v2-board-select"
          data-board-search
        />
      </label>
    </>
  );

  return (
    <section aria-labelledby="board-heading" data-v2="dream-board">
      <div className="flex flex-col gap-6 min-w-0">
        <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <h2 id="board-heading" className="v2-heading">The dream board</h2>
          {onFeed && (
            <button type="button" onClick={onFeed} className="hidden md:inline-block v2-caps text-sm text-v2-title border border-v2-ink-muted hover:border-v2-title px-5 py-3" data-board-feed>
              How to feed a piece
            </button>
          )}
        </header>

        {/* One bar: the three faces, and the filters (folded under "filter" on a phone). */}
        <div className="v2-board-bar" data-board-controls>
          <div className="flex items-center gap-1 md:gap-6" role="group" aria-label="Show">
            {(['dreams', 'art', 'people'] as const).map((v) => (
              <button
                key={v}
                type="button"
                className="v2-board-tab"
                aria-pressed={view === v}
                data-board-view={v}
                onClick={() => board.setView(v)}
              >
                {VIEW_LABEL[v]}
              </button>
            ))}
            <button
              type="button"
              className="md:hidden ml-auto v2-board-tab"
              aria-expanded={refining}
              onClick={() => setRefining(!refining)}
              data-board-filter
            >
              {narrowed ? 'filter ·' : 'filter'}
            </button>
          </div>
          <div className={`${refining ? 'grid' : 'hidden'} md:flex md:flex-wrap grid-cols-1 gap-3 md:gap-5 md:items-end md:w-full`} data-board-refine>
            {filters}
          </div>
        </div>
        {board.wordsUnavailable && !board.sample && <p className="v2-data text-v2-ink-muted">The dreams could not be read right now.</p>}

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

        {view === 'art' && (
          /* The art face keeps the kinds and how close you stand. */
          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2" data-board-art-controls>
            <div className="flex flex-wrap gap-x-4 gap-y-2" role="group" aria-label="Kind">
              {board.groups.map((g) => (
                <button key={g.value} type="button" className="v2-word text-xs" aria-pressed={board.query.group === g.value} onClick={() => board.setQuery({ group: g.value })}>
                  {g.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2" role="group" aria-label="How close you stand">
              {(['near', 'mid', 'far'] as const).map((d) => (
                <button key={d} type="button" aria-label={`Stand ${d}`} aria-pressed={board.density === d} onClick={() => board.setDensity(d)} className="group/stand grid place-items-center size-6">
                  <span aria-hidden className={`block rounded-full bg-v2-ink transition-opacity ${board.density === d ? 'opacity-100' : 'opacity-35 group-hover/stand:opacity-70'} ${d === 'near' ? 'size-3' : d === 'mid' ? 'size-2' : 'size-1'}`} />
                </button>
              ))}
            </div>
            <label className="flex items-baseline gap-2">
              <span className="v2-data text-v2-ink-muted">Status</span>
              <select value={board.query.status} onChange={(e) => board.setQuery({ status: e.target.value as BoardStatus | 'all' })} className="bg-v2-ground border-b border-v2-line font-body text-v2-ink py-1">
                {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
            <label className="flex items-baseline gap-2">
              <span className="v2-data text-v2-ink-muted">Order</span>
              <select value={board.query.sort} onChange={(e) => board.setQuery({ sort: e.target.value as BoardSort })} className="bg-v2-ground border-b border-v2-line font-body text-v2-ink py-1">
                {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
          </div>
        )}

        {view === 'people' && (
          <div className="flex flex-col gap-4" data-people-near>
            {board.yours ? (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <span className="block size-14 overflow-hidden bg-v2-raised">
                  {archiveById.get(board.yours.artworkId)?.coverImage && <ArtImage publicId={archiveById.get(board.yours.artworkId)!.coverImage!} alt="" variant="tile" />}
                </span>
                <p className="font-display text-xl text-v2-title">Closest to {board.yours.title} first</p>
                <button type="button" className="v2-link font-body text-sm" onClick={() => setPicking(true)}>Choose another</button>
                <button type="button" className="v2-link font-body text-sm" onClick={() => board.setYours(null)}>Show everyone</button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <p className="font-display text-xl text-v2-title">Find the people your piece is close to</p>
                <button type="button" className="v2-caps text-sm text-v2-ink border border-v2-line-strong hover:border-v2-brass px-5 py-3" onClick={() => setPicking(true)} data-which-yours>
                  Which piece is yours?
                </button>
              </div>
            )}
            {picking && <PickYours cards={board.cards} onPick={(key) => { board.setYours(key); setPicking(false); }} onClose={() => setPicking(false)} />}
          </div>
        )}

        {board.status === 'loading' && board.cards.length === 0 ? null : (
          <>
            {/* An opened piece this face does not list (a work without words, opened from the planet) opens above it. */}
            {openCard && !openListed && <ul className="flex flex-col">{renderRecord(openCard, 'block')}</ul>}
            {view === 'dreams' && (wordsShown.length > 0 ? (
              <ul ref={wordsList} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-8" data-board-words>
                {wordsShown.map((card) => (card.key === board.openKey && openIndex >= 0 ? renderRecord(card, 'col-span-full') : (
                  <DreamCard
                    key={card.key}
                    sample={board.sample}
                    card={card}
                    question={board.query.question}
                    leaving={leaving.has(card.key)}
                    kin={kinByKey.get(card.key) ?? null}
                    onOpen={() => board.open(card.key)}
                    onHot={() => setHot(card)}
                  />
                )))}
              </ul>
            ) : <p className="font-body text-lg text-v2-ink-muted" data-board-empty>Nothing matches that yet.</p>)}

            {view === 'people' && (people.length > 0 ? (
              <ul ref={wordsList} className="grid grid-cols-1 xl:grid-cols-2 gap-x-10" data-board-people>
                {people.map(({ card, bond }) => (card.key === board.openKey && openIndex >= 0 ? renderRecord(card, 'col-span-full my-6') : (
                  <PersonRow key={card.key} card={card} bond={bond} leaving={leaving.has(card.key)} onOpen={() => board.open(card.key)} onHot={() => setHot(card)} sample={board.sample} />
                )))}
              </ul>
            ) : <p className="font-body text-lg text-v2-ink-muted" data-board-empty>Nothing matches that yet.</p>)}

            {view === 'art' && shown.length > 0 && (
              <ul ref={list} className={`grid grid-flow-dense ${GRID[board.density]}`} data-board-list>
                {shown.map((card) => (card.key === board.openKey && openIndex >= 0 ? renderRecord(card, RECORD_SPAN[board.density]) : (
                  <Card key={card.key} card={card} far={far} near={board.density === 'near'} leaving={leaving.has(card.key)} kin={kinByKey.get(card.key) ?? null} onOpen={() => board.open(card.key)} />
                )))}
              </ul>
            )}
          </>
        )}

        {onFeed && (
          <button type="button" onClick={onFeed} className="md:hidden self-start v2-link font-body" data-board-feed-phone>
            How to feed a piece
          </button>
        )}
      </div>
    </section>
  );
};

export default DreamBoard;
