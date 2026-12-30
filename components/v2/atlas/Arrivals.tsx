import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import {
  KIND_OPTIONS, firstInCountry, matchesKind,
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
 * later". Since 30 December 2026 no number is shown here (his words, below): two
 * arrows walk from one light to the next in the order people joined, and Play
 * lights them one after another in that same order.
 *
 * Built to be added to: a new way to look is one entry in KIND_OPTIONS and one
 * line in matchesKind (utils/arrivals.ts), and the globe, the line and the
 * dream board all follow.
 */

const CHOSEN = 'n';
const TRAVEL_MS = 1500;
const REST_MS = 1300;
const GONE = 0.05;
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

/* ─── From light to light ────────────────────────────────────────────────── */

/**
 * One light to the next, in the order people joined, with no numbers (Adrian,
 * 30 December 2026, on the row of numbers that stood here: "These numbers
 * below do not fit. I don't want to see them figure out a better way."). The
 * planet turns to each, and round again after the last.
 */
const LightSteps: React.FC<{ shown: Arrival[]; chosen: Arrival | null; onChoose: (key: string) => void }> = ({ shown, chosen, onChoose }) => {
  const line = useMemo(() => [...shown].sort((a, b) => a.number - b.number), [shown]);
  if (!line.length) return null;
  const at = chosen ? line.findIndex((a) => a.key === chosen.key) : -1;
  // With none chosen, on begins with the first new piece and back with the last from before.
  const first = Math.max(0, line.findIndex((a) => a.number > 0));
  const on = line[at < 0 ? first : (at + 1) % line.length];
  const back = line[at < 0 ? (first - 1 + line.length) % line.length : (at - 1 + line.length) % line.length];
  const name = (a: Arrival) => [a.title, a.place?.city].filter(Boolean).join(', ');
  return (
    <div className="v2-light-steps" role="group" aria-label="From light to light" data-light-steps>
      <button type="button" onClick={() => onChoose(back.key)} aria-label={`The light before: ${name(back)}`} data-light-step="back">←</button>
      <span className="v2-light-now" data-legacy={(at >= 0 && chosen?.legacy) || undefined} data-light-now>{at >= 0 && chosen ? name(chosen) : 'From light to light'}</span>
      <button type="button" onClick={() => onChoose(on.key)} aria-label={`The next light: ${name(on)}`} data-light-step="on">→</button>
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
        <h2 className="v2-heading">{a.title}</h2>
        <button type="button" className="v2-word flex-none whitespace-nowrap" onClick={onClose}>close</button>
      </div>
      {a.photo
        ? <img src={a.photo} alt={`${a.title}, photographed by its keeper`} className="w-full max-h-64 object-contain" data-keeper-photo />
        : art?.coverImage && <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="tile" className="v2-claim-art" />}
      {a.legacy && <p className="v2-claim-kind" data-legacy>Legacy</p>}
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
        <LightSteps shown={board.arrivalsShown} chosen={chosen} onChoose={choose} />
      </div>
      {chosen && <ArrivalCard arrival={chosen} all={board.arrivals} onClose={() => choose(null)} onOpen={card ? () => onOpen(card.key) : null} />}
    </section>
  );
};

export default Arrivals;
