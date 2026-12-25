import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { atlasShare } from '../foundation/globe/lights';
import { FULL_ARCHIVE } from '../../../data/mockData';
import {
  KIND_OPTIONS, firstInCountry, matchesKind, nextNumbers, claimName, numberText,
  type Arrival, type PieceKind, type SizeBand,
} from '../../../utils/arrivals';
import { longestSideCm } from '../../../utils/resonantGrid';
import ArtImage from '../../ArtImage';
import { SIZE_LABELS } from '../collection/filters';
import type { GlobeArrangement, GlobeHandle } from '../foundation/globe/GlobeCanvas';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { altFor, sizeBand } from '../workDisplay';
import type { DreamBoardState } from './useDreamBoard';

/**
 * Who joined, and when (Adrian, 25 December 2026, canon/rulings.md G81 to G86):
 * "these numbers move across the planet. And as they are moving across the
 * planet, you can see who claimed what who became a part of this earlier and
 * later". Zero stands in the middle; legacy pieces count down to its left, new
 * ones up to its right. A number chosen here turns the planet to its light;
 * Play carries each number across the planet in the order people truly came.
 *
 * Built to be added to: a new way to look is one entry in KIND_OPTIONS and one
 * line in matchesKind (utils/arrivals.ts), and the globe, the line and the
 * dream board all follow.
 */

const CHOSEN = 'n';
/** How many numbers stand either side of the chosen one; the rest come as you move. */
const REACH = 60;
const TRAVEL_MS = 1500;
const REST_MS = 1300;
const GONE = 0.05;
/** How far the numbers stand outside the planet's edge. */
const OUTSIDE = 46;
/** On a phone the planet already fills its place, so it only turns. */
const closeness = (zoom: number) => (window.matchMedia('(min-width: 1024px)').matches ? zoom : 1);

const bandById = new Map(FULL_ARCHIVE.map((art) => [art.id, sizeBand(art)]));
const signatureIds = new Set(FULL_ARCHIVE.filter((art) => art.isSignaturePiece).map((art) => art.id));

export type ArrivalsState = {
  chosen: Arrival | null;
  choose: (key: string | null) => void;
  playing: boolean;
  play: () => void;
  stop: () => void;
  /** Narrow to one kind or size, and turn the planet to where those pieces are. */
  narrow: (next: { kind?: PieceKind; size?: SizeBand }) => void;
  arrangement: GlobeArrangement;
};

/** The chosen number, the playing, and how the globe is dressed for them. */
export function useArrivals(board: DreamBoardState, globe: React.RefObject<GlobeHandle | null>, onPlanet: boolean): ArrivalsState {
  const [params, setParams] = useSearchParams();
  const chosen = board.arrivals.find((a) => a.key === params.get(CHOSEN)) ?? null;
  /** While playing: how many of the shown arrivals have landed. null when not. */
  const [landed, setLanded] = useState<number | null>(null);
  const timer = useRef(0);
  const { kind, size } = board.query;

  const mark = useCallback((key: string | null) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    if (key) next.set(CHOSEN, key);
    else next.delete(CHOSEN);
    return next;
  }, { replace: true, preventScrollReset: true }), [setParams]);

  const stop = useCallback(() => {
    window.clearTimeout(timer.current);
    setLanded(null);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // Another filter, or leaving the planet, ends the playing.
  useEffect(() => stop, [kind, size, onPlanet, stop]);

  const choose = useCallback((key: string | null) => {
    stop();
    mark(key);
    const at = board.arrivals.find((a) => a.key === key)?.place;
    if (at) globe.current?.flyTo(at.lat, at.lng, closeness(1.25));
  }, [stop, mark, board.arrivals, globe]);

  const play = useCallback(() => {
    const list = board.arrivalsShown;
    if (!list.length) return;
    window.clearTimeout(timer.current);
    mark(null);
    setLanded(0);
    // Legacy and new pieces each have their own line, so each runs on from the last of its kind.
    const last: { legacy?: Arrival; fresh?: Arrival } = {};
    const step = (i: number) => {
      if (i >= list.length) {
        timer.current = window.setTimeout(() => setLanded(null), REST_MS);
        return;
      }
      const next = list[i];
      const own = next.legacy ? 'legacy' : 'fresh';
      const before = last[own];
      const travels = Boolean(next.place && before);
      if (next.place) globe.current?.flyTo(next.place.lat, next.place.lng, closeness(1.12));
      if (travels) globe.current?.send(before!.key, next.key, TRAVEL_MS);
      if (next.place) last[own] = next;
      timer.current = window.setTimeout(() => {
        setLanded(i + 1);
        mark(next.key);
        timer.current = window.setTimeout(() => step(i + 1), REST_MS);
      }, travels ? TRAVEL_MS : next.place ? 900 : 200);
    };
    step(0);
  }, [board.arrivalsShown, mark, globe]);

  const narrow = useCallback((next: { kind?: PieceKind; size?: SizeBand }) => {
    const query = { kind, size, ...next };
    board.setQuery(next);
    const at = (query.kind || query.size) && board.arrivals.find((a) => a.place && matchesKind(a, query.kind, query.size))?.place;
    if (at) globe.current?.flyTo(at.lat, at.lng, 1);
    else globe.current?.home();
  }, [board, globe, kind, size]);

  const chosenKey = chosen?.key ?? null;
  const arrangement = useMemo<GlobeArrangement>(() => {
    const here = new Set((landed === null ? board.arrivalsShown : board.arrivalsShown.slice(0, landed)).map((a) => a.key));
    return {
      ordered: onPlanet,
      chosen: chosenKey,
      level: (light) => {
        if (light.key) return here.has(light.key) ? 1 : landed === null ? GONE : 0;
        if (landed !== null) return light.kind === 'studio' ? 0.3 : 0;
        if (!kind && !size) return 1;
        const id = light.artworkIds[0];
        if (!id) return GONE;
        return matchesKind({ legacy: false, claimed: false, commission: false, signature: signatureIds.has(id), band: bandById.get(id) ?? null }, kind, size) ? 1 : GONE;
      },
    };
  }, [board.arrivalsShown, landed, onPlanet, chosenKey, kind, size]);

  return { chosen, choose, playing: landed !== null, play, stop, narrow, arrangement };
}

/* ─── The line of numbers ───────────────────────────────────────────────── */

const NumberLine: React.FC<{ all: Arrival[]; shown: Arrival[]; chosen: Arrival | null; onChoose: (key: string) => void }> = ({ all, shown, chosen, onChoose }) => {
  const box = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const line = useMemo(() => [...shown].sort((a, b) => a.number - b.number), [shown]);
  const at = chosen ? line.findIndex((a) => a.key === chosen.key) : line.findIndex((a) => a.number > 0);
  const middle = at < 0 ? line.length : at;
  const near = line.slice(Math.max(0, middle - REACH), middle + REACH);
  const next = nextNumbers(all);
  const whole = shown.length === all.length && near.length === line.length;

  // The numbers follow the planet's own lower edge, just outside it.
  useEffect(() => {
    const el = box.current;
    const planet = el?.closest('.v2-world')?.querySelector<HTMLElement>('.v2-atlas-globe');
    if (!el || !planet) return undefined;
    const bend = () => {
      const rim = Math.min(planet.clientWidth, planet.clientHeight) * atlasShare(planet.clientWidth, planet.clientHeight) + OUTSIDE;
      if (rim <= 0) return;
      el.style.setProperty('--claim-bottom', `${planet.clientHeight / 2 - rim - 22}px`);
      const centre = el.scrollLeft + el.clientWidth / 2;
      for (const child of Array.from(el.children) as HTMLElement[]) {
        const x = Math.min(rim * 0.9, Math.abs(child.offsetLeft + child.offsetWidth / 2 - centre));
        child.style.transform = `translateY(${Math.round(Math.sqrt(rim * rim - x * x) - rim)}px)`;
      }
    };
    bend();
    const watch = new ResizeObserver(bend);
    watch.observe(planet);
    el.addEventListener('scroll', bend, { passive: true });
    return () => { watch.disconnect(); el.removeEventListener('scroll', bend); };
  }, [near.length, whole]);

  // The chosen number, or zero, stands in the middle.
  useEffect(() => {
    const el = box.current;
    const target = el?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? el?.querySelector<HTMLElement>('[data-zero]');
    if (el && target) el.scrollTo({ left: target.offsetLeft + target.offsetWidth / 2 - el.clientWidth / 2, behavior: reduced ? 'auto' : 'smooth' });
  }, [chosen?.key, near.length, reduced]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const goal = line[chosen && at >= 0 ? at + dir : middle + (dir < 0 ? -1 : 0)];
    if (!goal) return;
    onChoose(goal.key);
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true }));
  };
  const stop = chosen && at >= 0 ? chosen.key : near[Math.min(near.length - 1, line.findIndex((a) => a.number > 0) < 0 ? near.length - 1 : middle)]?.key;
  const one = (a: Arrival) => (
    <button
      key={a.key}
      type="button"
      className="v2-claim-number"
      aria-pressed={a.key === chosen?.key}
      aria-label={[claimName(a.number), a.title, a.place?.city].filter(Boolean).join(', ')}
      tabIndex={a.key === stop ? 0 : -1}
      data-legacy={a.legacy || undefined}
      data-rare={a.commission ? 'commission' : a.signature ? 'signature' : undefined}
      onClick={() => onChoose(a.key)}
    >
      {numberText(a.number)}
    </button>
  );
  return (
    <div ref={box} className="v2-claim-line" role="group" aria-label="The order people joined" onKeyDown={onKeyDown} data-claim-line>
      {whole && <Link to="/door" className="v2-claim-number v2-claim-next" data-legacy aria-label={`${claimName(next.legacy)} is next. Bring your piece.`} data-next="legacy">{numberText(next.legacy)}</Link>}
      {near.filter((a) => a.number < 0).map(one)}
      <span className="v2-claim-zero" data-zero>0</span>
      {near.filter((a) => a.number > 0).map(one)}
      {whole && <Link to="/creations" className="v2-claim-number v2-claim-next" aria-label={`${claimName(next.new)} is next. See the works.`} data-next="new">{next.new}</Link>}
    </div>
  );
};

/* ─── The one you chose ─────────────────────────────────────────────────── */

const ArrivalCard: React.FC<{ arrival: Arrival; all: Arrival[]; onClose: () => void; onOpen: (() => void) | null }> = ({ arrival: a, all, onClose, onOpen }) => {
  const art = FULL_ARCHIVE.find((w) => w.id === a.artworkId);
  const first = firstInCountry(a, all);
  const cm = longestSideCm(art?.dimensions);
  const kind = [a.commission ? 'Commission' : a.signature ? 'Signature' : null, cm ? `${Math.round(cm)} cm` : null].filter(Boolean).join(' · ');
  return (
    <aside className="v2-glass v2-claim-card" aria-live="polite" data-arrival={a.key}>
      <div className="flex w-full items-start justify-between gap-4">
        <p className="v2-claim-big" data-legacy={a.legacy || undefined}>{a.legacy && <span className="v2-claim-kind">Legacy </span>}{numberText(a.number)}</p>
        <button type="button" className="v2-word" onClick={onClose}>close</button>
      </div>
      {a.photo
        ? <img src={a.photo} alt={`${a.title}, photographed by its keeper`} className="w-full max-h-64 object-contain" data-keeper-photo />
        : art?.coverImage && <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="tile" className="v2-claim-art" />}
      <h2 className="v2-heading">{a.title}</h2>
      {a.sample && <span className="v2-sample-stamp" data-sample-stamp>Sample</span>}
      {kind && <p className="v2-data text-v2-ink-muted">{kind}</p>}
      <p className="font-body text-v2-ink">
        {[a.who, a.place ? `${a.place.city}, ${a.place.country}` : 'held, location private'].filter(Boolean).join(' · ')}
      </p>
      {(a.when || a.where) && <p className="font-body text-sm text-v2-ink-muted">{[a.when, a.where].filter(Boolean).join(' · ')}</p>}
      {first && <p className="font-body text-sm text-v2-ink-muted" data-first-light>First light in {first}</p>}
      {onOpen && <button type="button" className="v2-link font-body text-sm" onClick={onOpen}>Open its record</button>}
    </aside>
  );
};

const Arrivals: React.FC<{ board: DreamBoardState; state: ArrivalsState; onOpen: (key: string) => void }> = ({ board, state, onOpen }) => {
  const reduced = useReducedMotion();
  const { chosen, choose, playing, play, stop, narrow } = state;
  const { kind, size } = board.query;
  const card = chosen ? board.cards.find((c) => c.publicCode === chosen.key || (chosen.sample && c.sampleArrival && c.artworkId === chosen.artworkId)) : undefined;
  return (
    <section className="v2-arrivals" aria-label="Who joined, and when" data-v2="arrivals">
      <div className="v2-arrivals-bar">
        <div className="v2-arrivals-words">
          <div className="v2-arrivals-kinds" role="group" aria-label="Which pieces">
            {KIND_OPTIONS.map((o) => (
              <button key={o.value} type="button" className="v2-word" aria-pressed={(kind ?? 'all') === o.value} data-arrivals-kind={o.value}
                onClick={() => narrow({ kind: o.value === 'all' ? undefined : o.value as PieceKind })}>{o.label}</button>
            ))}
          </div>
          <label className="flex items-baseline">
            <span className="sr-only">Size of the piece</span>
            <select className="v2-board-select" value={size ?? ''} data-arrivals-size
              onChange={(e) => narrow({ size: (e.target.value || undefined) as SizeBand | undefined })}>
              <option value="">Every size</option>
              {(Object.keys(SIZE_LABELS) as SizeBand[]).map((b) => <option key={b} value={b}>{SIZE_LABELS[b]}</option>)}
            </select>
          </label>
          {!reduced && board.arrivalsShown.length > 1 && (
            <button type="button" className="v2-word" onClick={playing ? stop : play} data-arrivals-play>{playing ? 'Stop' : 'Play'}</button>
          )}
        </div>
        <NumberLine all={board.arrivals} shown={board.arrivalsShown} chosen={chosen} onChoose={choose} />
      </div>
      {chosen && <ArrivalCard arrival={chosen} all={board.arrivals} onClose={() => choose(null)} onOpen={card ? () => onOpen(card.key) : null} />}
    </section>
  );
};

export default Arrivals;
