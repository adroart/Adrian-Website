import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

import { OPENING_INVOCATION } from '../../../data/v2/openingWords';
import type { Artwork } from '../../../types';
import { cardUrl as urlOfCard, currentReading } from '../../../utils/reading';
import { companionCardUrl, contextualCardReturn, ulCardNumber } from '../../../utils/universalLanguage';
import HexagramMark from '../foundation/HexagramMark';
import { useReducedMotion } from '../foundation/useReducedMotion';
import WordsSide from './WordsSide';
import PieceFeatures, { OPENING_STEPS, type PieceFeature } from '../opening/PieceFeatures';

/**
 * The sides of a piece (H40, Adrian, 29 December 2026: "each one of those links underneath it ... flips the
 * card over and opens up something really nice", and "connected to the art on the bottom. Almost as a tab so
 * they know they're on the piece and then they know they can go to the other ones"). The tabs are joined to the
 * foot of the art. Choosing one turns the piece over, in depth and at its true shape, to that side.
 */
export type Side = 'piece' | 'made' | 'card' | 'words';

/** His five steps, for a piece his process makes: cut in wood and painted. Crystals only where the piece carries or is offered them. */
export function stepsFor(art: Pick<Artwork, 'series' | 'material'>): PieceFeature[] {
  const material = art.material ?? '';
  if (!/cut wood/i.test(material) || !/acrylic|paint/i.test(material)) return [];
  const crystals = art.series === 'Universal Language' || /gem|crystal|stone/i.test(material);
  return OPENING_STEPS.filter((s) => s.key !== 'crystals' || crystals);
}

export function sidesFor(art: Pick<Artwork, 'series' | 'material' | 'coverImage'>): Side[] {
  const out: Side[] = ['piece'];
  if (stepsFor(art).length > 0) out.push('made');
  if (companionCardUrl(art)) out.push('card');
  // Every piece takes words (G89).
  out.push('words');
  return out;
}

export const sideIn = (value: string | null, sides: Side[]): Side => sides.find((s) => s === value) ?? 'piece';

const OUT_MS = 300;
const IN_MS = 460;

/**
 * Turns `ref` over when the chosen side changes, and says which side faces the visitor. The side swaps when it
 * is edge on, so only one is ever drawn; at rest there is no transform at all, so looking closer works as before.
 */
export function useTurn(ref: React.RefObject<HTMLElement | null>, side: Side, sides: Side[], pieceId: string): Side {
  const still = useReducedMotion();
  const [face, setFace] = useState<Side>(side);
  const shown = useRef({ face: side, pieceId });
  const playing = useRef<Animation | null>(null);
  const order = sides.join();

  useLayoutEffect(() => {
    const from = shown.current;
    playing.current?.cancel();
    const put = () => { shown.current = { face: side, pieceId }; setFace(side); };
    const el = ref.current;
    if (from.face === side || from.pieceId !== pieceId || !el || typeof el.animate !== 'function') { put(); return undefined; }
    if (still) {
      put();
      playing.current = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
      return undefined;
    }
    let live = true;
    const list = order.split(',');
    const way = list.indexOf(side) > list.indexOf(from.face) ? 1 : -1;
    const out = el.animate([{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${-90 * way}deg)` }], { duration: OUT_MS, easing: 'cubic-bezier(.5, 0, .9, .6)', fill: 'forwards' });
    playing.current = out;
    out.onfinish = () => {
      if (!live) return;
      put();
      playing.current = el.animate([{ transform: `rotateY(${90 * way}deg)` }, { transform: 'rotateY(0deg)' }], { duration: IN_MS, easing: 'cubic-bezier(.1, .5, .25, 1)' });
      out.cancel();
    };
    return () => { live = false; };
  }, [ref, side, order, pieceId, still]);

  // A new piece never opens on the last one's side, even for one frame.
  return shown.current.pieceId === pieceId ? face : side;
}

const NAMES: Record<Side, string> = { piece: 'The piece', made: 'How it’s made', card: 'Its card', words: 'Its words' };

const Mark: React.FC<{ side: Side; card: number | null }> = ({ side, card }) => {
  if (side === 'card') return card ? <HexagramMark card={card} /> : null;
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {side === 'piece'
        ? <><rect x="4" y="4" width="16" height="16" /><circle cx="12" cy="12" r="5" /><path d="M12 4v16M4 12h16" /></>
        : side === 'words' ? <><path d="M3.5 5h12v8.5H9L5.8 16.6v-3.1H3.5Z" /><path d="M18.2 9h2.3v8.5h-2.3v3.1L15 17.5h-4.2" /></>
        : <><path d="M12 4 20.5 8.5 12 13 3.5 8.5Z" /><path d="M3.5 12.2 12 16.7l8.5-4.5" /><path d="M3.5 15.9 12 20.4l8.5-4.5" /></>}
    </svg>
  );
};

export const SIDE_PANEL = 'piece-side-panel';

export const SideTabs: React.FC<{ art: Artwork; sides: Side[]; side: Side; onSide: (side: Side) => void }> = ({ art, sides, side, onSide }) => {
  const refs = useRef<Partial<Record<Side, HTMLButtonElement | null>>>({});
  const onKey = (e: React.KeyboardEvent) => {
    const at = sides.indexOf(side);
    const to = e.key === 'ArrowRight' ? at + 1 : e.key === 'ArrowLeft' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? sides.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const next = sides[(to + sides.length) % sides.length];
    onSide(next);
    refs.current[next]?.focus();
  };
  return (
    <div role="tablist" aria-label="Turn the piece over" className="v2-sides-tabs" onKeyDown={onKey} data-piece-tabs>
      {sides.map((s) => (
        <button
          key={s}
          ref={(el) => { refs.current[s] = el; }}
          type="button"
          role="tab"
          id={`piece-tab-${s}`}
          aria-selected={s === side}
          aria-controls={SIDE_PANEL}
          tabIndex={s === side ? 0 : -1}
          onClick={() => onSide(s)}
          data-side-tab={s}
        >
          <Mark side={s} card={ulCardNumber(art.coverImage)} />
          <span>{NAMES[s]}</span>
        </button>
      ))}
    </div>
  );
};

const readings = () => import('../../../data/v2/cardReadings.json').then(({ default: all }) => all as Record<string, string[]>);

/** The Universal Language part of the card's reading (P55), word for word from Mandala Codes (scripts/sync-card-readings.mjs). */
function useCardReading(card: number | null): string[] {
  const [reading, setReading] = useState<{ card: number; text: string[] } | null>(null);
  useEffect(() => {
    if (card === null) return undefined;
    let here = true;
    readings()
      .then((all) => { if (here) setReading({ card, text: all[card] ?? [] }); })
      .catch(() => { /* the side stands without it, and the card is one press away */ });
    return () => { here = false; };
  }, [card]);
  return reading?.card === card ? reading.text : [];
}

/** His own line, before any card: a card is one way of reading a piece, never what the piece means. */
const HIS_LINE = OPENING_INVOCATION.lines[0].split('. ')[0] + '.';

const CardSide: React.FC<{ art: Artwork; reading: string[] }> = ({ art, reading }) => {
  const { search } = useLocation();
  const [whole, setWhole] = useState(false);
  const cardUrl = companionCardUrl(art);
  const card = ulCardNumber(art.coverImage);
  if (!cardUrl || card === null) return null;
  // Their reading is kept for the whole visit, so the way back stays after they have walked on and returned.
  const back = contextualCardReturn(art, search) ?? (currentReading(search) === card ? urlOfCard(card) : null);
  return (
    <div className="v2-side-card" data-card-side>
      <p className="v2-side-line">{HIS_LINE}</p>
      <HexagramMark card={card} className="v2-side-sign" />
      <p className="v2-caps text-xs text-v2-ink-muted">Universal Language {card}</p>
      <div className="v2-side-reading" data-card-reading data-whole={whole ? '' : undefined}>
        {reading.map((p, i) => <p key={i}>{p}</p>)}
      </div>
      {reading.length > 1 && !whole && <button type="button" className="v2-link v2-hit font-body text-sm" onClick={() => setWhole(true)} data-read-rest>Read the rest</button>}
      <a href={back ?? cardUrl} className="v2-link font-body text-sm" data-card-link={back ? 'return' : 'card'}>
        {back ? 'Return to your reading on Mandala Codes' : 'Explore this piece’s companion card on Mandala Codes'}
      </a>
    </div>
  );
};

/** The side turned to the visitor, when it is not the art itself. */
export const BackSide: React.FC<{ art: Artwork; face: Side; sides: Side[] }> = ({ art, face, sides }) => {
  const reading = useCardReading(sides.includes('card') ? ulCardNumber(art.coverImage) : null);
  // The first picture of the making is fetched once the page is quiet, so the turn never lands on an empty frame.
  const steps = stepsFor(art);
  const poster = steps.find((s) => s.film)?.film?.poster;
  const warm = useCallback(() => { if (poster) new Image().src = poster; }, [poster]);
  useEffect(() => {
    const t = window.setTimeout(warm, 2500);
    return () => window.clearTimeout(t);
  }, [warm]);
  if (face === 'piece') return null;
  return (
    <div className="v2-turned" data-piece-back={face}>
      {face === 'made' && <PieceFeatures work={art} steps={steps} autoPlay />}
      {face === 'words' && <WordsSide key={art.id} art={art} />}
      {face === 'card' && <CardSide key={art.id} art={art} reading={reading} />}
    </div>
  );
};

/** The label under the art, like the plaque beside a piece in a museum: its name, who made it, and what it is. */
export const Plaque: React.FC<{ art: Artwork; title: string; size: string | null }> = ({ art, title, size }) => (
  <header className="v2-plaque v2-piece-head" data-piece-plaque>
    <h1 className="v2-title v2-piece-title">{title}</h1>
    <p className="v2-plaque-maker">Adrian Rasmussen</p>
    <p className="v2-plaque-facts" data-plaque-facts>{[art.year, plainCase(art.material), size].filter(Boolean).map((one, i) => <React.Fragment key={i}>{i > 0 && ' · '}<span className="whitespace-nowrap">{one}</span></React.Fragment>)}</p>
  </header>
);

/** The catalogue writes "Laser Cut Wood, Acrylic"; a plaque reads it as a sentence would. */
const plainCase = (text?: string) => (text ? text.charAt(0) + text.slice(1).toLowerCase() : '');
