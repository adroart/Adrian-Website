import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { cutoutAt } from '../../../data/v2/cutouts';
import { COLOUR_LABELS, type ColourFamily } from '../../../data/v2/workColours';
import type { Artwork } from '../../../types';
import { img } from '../../../utils/media';
import type { SizeBand } from '../workDisplay';
import { SIZE_LABELS } from './filters';
import { GRID_SORTS, type GridSort } from './gridField';
import CutImage from './CutImage';
import { ON_GLOBE } from './wanderFacets';

export type Show = 'all' | 'available' | 'priced' | 'lit' | 'held';
export const SHOW_LABELS: Record<Show, string> = { all: 'Every work', available: 'In stock, ready to ship', priced: 'With a price', lit: 'Lit from within', held: 'Saved' };
const BANDS: SizeBand[] = ['small', 'medium', 'large'];
const SORT_NAMES: Record<GridSort, string> = { series: 'By series', size: 'By size', title: 'By title', price: 'By price, lowest first' };

type Tray = 'colour' | 'size' | 'show' | 'place' | 'arrange';

export interface DockProps {
  count: number;
  series: readonly Series[];
  group: string | null;
  onGroup: (name: string | null) => void;
  filtered: boolean;
  onClear: () => void;
  colours: ReadonlyArray<{ value: ColourFamily; label: string }>;
  colour: ColourFamily | null;
  onColour: (c: ColourFamily | null) => void;
  band: SizeBand | null;
  onBand: (b: SizeBand | null) => void;
  show: Show;
  onShow: (s: Show) => void;
  /** How many works the visitor holds. */
  kept: number;
  /** Where held works are compared and seen in a room. */
  roomHref: string;
  /** Select is on: a touch on a work collects it. */
  collecting: boolean;
  onCollecting: (on: boolean) => void;
  places: readonly string[];
  place: string | null;
  onPlace: (p: string | null) => void;
  sort: GridSort;
  onSort: (s: GridSort) => void;
  scaleStep: number;
  scaleSteps: number;
  onScaleStep: (n: number) => void;
  seeAllHref: string;
  onOpenChange?: (open: boolean) => void;
}

const thumb = (art: Pick<Artwork, 'id' | 'coverImage'>) => cutoutAt(art, 200) ?? img(art.coverImage, { w: 200 });

/** One choice in a tray: a picture, a swatch or a drawn mark. Its name is read aloud and shown in the tray's one line. */
const Pick: React.FC<{
  name: string;
  pressed: boolean;
  onPick: () => void;
  onName: (name: string | null) => void;
  children: React.ReactNode;
  data?: string;
}> = ({ name, pressed, onPick, onName, children, data }) => (
  <button
    type="button"
    className="v2-pick"
    aria-label={name}
    aria-pressed={pressed}
    title={name}
    data-pick={data}
    onClick={onPick}
    onPointerEnter={(e) => e.pointerType === 'mouse' && onName(name)}
    onPointerLeave={() => onName(null)}
    onFocus={() => onName(name)}
    onBlur={() => onName(null)}
  >
    {children}
  </button>
);

/** Drawn marks, a few strokes each. They are shapes of the thing itself, never a badge. */
const Mark: React.FC<{ kind: 'series' | 'size' | 'title' | 'rows' | 'arrange' | 'globe' | 'pin' | 'room' | 'price' }> = ({ kind }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true" className="v2-mark">
    {kind === 'series' && (<><circle cx="6" cy="7" r="2.2" /><circle cx="12" cy="7" r="2.2" /><circle cx="6" cy="16" r="2.2" fill="currentColor" /><circle cx="12" cy="16" r="2.2" fill="currentColor" /><circle cx="18" cy="16" r="2.2" fill="currentColor" /></>)}
    {kind === 'size' && (<><circle cx="6.5" cy="13" r="5" /><circle cx="15.5" cy="15" r="3" /><circle cx="21" cy="16.5" r="1.5" /></>)}
    {kind === 'title' && (<><path d="M3.5 17 7 7l3.5 10M4.8 13.5h4.4" /><path d="M14 8h6l-6 9h6" /></>)}
    {kind === 'rows' && (<><path d="M4 6h3M4 12h3M4 18h3M10 6h10M10 12h10M10 18h10" /></>)}
    {kind === 'arrange' && (<>{[6, 12, 18].flatMap((y) => [6, 12, 18].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.1" fill="currentColor" />))}</>)}
    {kind === 'globe' && (<><circle cx="12" cy="12" r="8" /><path d="M4 12h16M12 4c3.2 2.6 3.2 13.4 0 16M12 4c-3.200 2.600-3.200 13.4 0 16" /></>)}
    {kind === 'room' && (<><path d="M3 4h18v13H3zM3 20h18" /><rect x="9" y="7.5" width="6" height="6" /></>)}
    {kind === 'price' && (<><path d="M4 4h7l9 9-7 7-9-9z" /><circle cx="8" cy="8" r="1.2" fill="currentColor" /></>)}
    {kind === 'pin' && (<><circle cx="12" cy="12" r="8" /><circle cx="14.5" cy="9.5" r="1.8" fill="currentColor" /></>)}
  </svg>
);

export interface Series {
  name: string;
  count: number;
  /** The work that stands for the series. */
  cover: Pick<Artwork, 'id' | 'coverImage'>;
}

/**
 * The series, along the foot of the canvas (A23, A36; Adrian, 16 December
 * 2026: "Maybe the selections are more the series? Not the sort modes on the
 * bottoms"). Each series is one of its own works, cut out to its outline.
 * Touch one and the canvas becomes that series; touch it again for every
 * work. The name of the one under the finger, or the one chosen, stands above it.
 */
const SeriesRow: React.FC<{ series: readonly Series[]; group: string | null; onGroup: (name: string | null) => void }> = ({ series, group, onGroup }) => {
  const [hover, setHover] = useState<string | null>(null);
  const named = hover ?? group;
  return (
    <div role="group" aria-label="Series" className="v2-series" data-wander-rail>
      <button type="button" className="v2-rail-all" aria-label="Every series" title="Every series" aria-pressed={group === null} onClick={() => onGroup(null)}>
        <span aria-hidden="true" />
      </button>
      {series.map((s) => (
        <button
          key={s.name}
          type="button"
          className="v2-rail-item"
          aria-label={s.name}
          title={s.name}
          aria-pressed={group === s.name}
          data-series={s.name}
          onClick={() => onGroup(group === s.name ? null : s.name)}
          onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(s.name)}
          onPointerLeave={() => setHover(null)}
          onFocus={() => setHover(s.name)}
          onBlur={() => setHover(null)}
        >
          <CutImage className="v2-rail-art" src={thumb(s.cover)} />
          {named === s.name && <span className="v2-rail-name v2-data v2-micro" data-rail-name>{`${s.name} · ${s.count}`}</span>}
        </button>
      ))}
    </div>
  );
};

/**
 * The Wander dock (A22, A36): the series along the foot of the canvas with
 * Select beside them, and the tools (colour, size, what to show, place,
 * arrange) as a few small seeds at the left edge. A seed shows what is chosen as a picture (a colour, a circle
 * the size of the piece, a light). Touch one and a
 * single row of choices opens above it; touch a choice and the canvas
 * regathers. The only words are one quiet line naming the choice under the
 * finger, and the count while something is filtered.
 */
const WanderDock: React.FC<DockProps> = (p) => {
  const [tray, setTray] = useState<Tray | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const { onOpenChange } = p;
  useEffect(() => {
    onOpenChange?.(tray !== null);
  }, [tray, onOpenChange]);
  useEffect(() => {
    if (!tray) return undefined;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
      if (!(e instanceof KeyboardEvent) && ref.current?.contains(e.target as Node)) return;
      setTray(null);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [tray]);

  const seed = (which: Tray, name: string, active: boolean, body: React.ReactNode) => (
    <button
      type="button"
      className="v2-seed"
      aria-label={name}
      title={name}
      aria-expanded={tray === which}
      data-seed={which}
      data-active={active || undefined}
      onClick={() => {
        setHover(null);
        setTray((t) => (t === which ? null : which));
      }}
    >
      {body}
    </button>
  );

  const chosenName: Record<Tray, string> = {
    colour: p.colour ? COLOUR_LABELS[p.colour] : 'Every colour',
    size: p.band ? SIZE_LABELS[p.band] : 'Any size',
    show: SHOW_LABELS[p.show],
    place: p.place === null ? 'Anywhere' : p.place === ON_GLOBE ? 'On the globe' : p.place,
    arrange: SORT_NAMES[p.sort],
  };

  return (
    <>
    <div ref={ref} className="v2-tools" data-wander-tools onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
      {tray && (
        <div className="v2-tray" data-wander-tray={tray}>
          <p className="v2-data v2-micro text-v2-ink-muted v2-tray-name" aria-live="polite" data-tray-name>{hover ?? chosenName[tray]}</p>
          {tray === 'colour' && (
            <div role="group" aria-label="Colour" className="v2-tray-row">
              <Pick name="Every colour" pressed={!p.colour} onPick={() => p.onColour(null)} onName={setHover}><span className="v2-swatch" data-colour="all" /></Pick>
              {p.colours.map((c) => (
                <Pick key={c.value} name={c.label} pressed={p.colour === c.value} onPick={() => p.onColour(c.value)} onName={setHover}><span className="v2-swatch" data-colour={c.value} /></Pick>
              ))}
            </div>
          )}
          {tray === 'size' && (
            <div role="group" aria-label="Size band" className="v2-tray-row">
              <Pick name="Any size" pressed={!p.band} onPick={() => p.onBand(null)} onName={setHover}><span className="v2-rings" /></Pick>
              {BANDS.map((b) => (
                <Pick key={b} name={SIZE_LABELS[b]} pressed={p.band === b} onPick={() => p.onBand(b)} onName={setHover}><span className="v2-round" data-band={b} /></Pick>
              ))}
            </div>
          )}
          {tray === 'show' && (
            <div role="group" aria-label="Show" className="v2-tray-row">
              {(['all', 'available', 'priced', 'lit', ...(p.kept > 0 || p.show === 'held' ? ['held'] : [])] as Show[]).map((s) => (
                <Pick key={s} name={SHOW_LABELS[s]} pressed={p.show === s} onPick={() => p.onShow(s)} onName={setHover}>{s === 'priced' ? <Mark kind="price" /> : <span className="v2-show-light" data-show={s} />}</Pick>
              ))}
            </div>
          )}
          {tray === 'place' && (
            <div role="group" aria-label="Place" className="v2-tray-row">
              <Pick name="Anywhere" pressed={p.place === null} onPick={() => p.onPlace(null)} onName={setHover}><span className="v2-rings" /></Pick>
              <Pick name="On the globe" pressed={p.place === ON_GLOBE} onPick={() => p.onPlace(ON_GLOBE)} onName={setHover}><Mark kind="globe" /></Pick>
              {p.places.map((c) => (
                <button key={c} type="button" className="v2-word text-xs whitespace-nowrap" aria-pressed={p.place === c} onClick={() => p.onPlace(c)}>{c}</button>
              ))}
            </div>
          )}
          {tray === 'arrange' && (
            <div className="v2-tray-row">
              <div role="group" aria-label="Sort by" className="flex items-center gap-1">
                {GRID_SORTS.map((s) => (
                  <Pick key={s.value} name={SORT_NAMES[s.value]} data={s.value} pressed={p.sort === s.value} onPick={() => p.onSort(s.value)} onName={setHover}><Mark kind={s.value} /></Pick>
                ))}
              </div>
              <span aria-hidden="true" className="v2-dock-sep" />
              <div role="group" aria-label="Piece size" className="flex items-center" data-wander-scale={p.scaleStep}>
                {Array.from({ length: p.scaleSteps }, (_, n) => (
                  <Pick key={n} name={`Pieces at size ${n + 1} of ${p.scaleSteps}`} pressed={p.scaleStep === n} onPick={() => p.onScaleStep(n)} onName={(name) => setHover(name ? (n < p.scaleStep ? 'Smaller pieces' : n > p.scaleStep ? 'Larger pieces' : 'Piece size') : null)}>
                    <span className="v2-step" data-step={n} />
                  </Pick>
                ))}
              </div>
              <span aria-hidden="true" className="v2-dock-sep" />
              <Link to={p.seeAllHref} className="v2-pick" aria-label="See all" title="See all, as a list" onPointerEnter={() => setHover('See all, as a list')} onPointerLeave={() => setHover(null)}>
                <Mark kind="rows" />
              </Link>
              {/* The same works as lights on the globe: one system, two views. */}
              <Link to="/atlas" className="v2-pick" aria-label="Globe" title="On the globe" onPointerEnter={() => setHover('On the globe')} onPointerLeave={() => setHover(null)} data-wander-globe>
                <Mark kind="globe" />
              </Link>
            </div>
          )}
        </div>
      )}
      <div className="v2-tools-bar">
        {p.colours.length > 1 && seed('colour', `Colour: ${chosenName.colour}`, !!p.colour, <span className="v2-swatch" data-colour={p.colour ?? 'all'} />)}
        {seed('size', `Size: ${chosenName.size}`, !!p.band, p.band ? <span className="v2-round" data-band={p.band} /> : <span className="v2-rings" />)}
        {seed('show', `Show: ${chosenName.show}`, p.show !== 'all', p.show === 'priced' ? <Mark kind="price" /> : <span className="v2-show-light" data-show={p.show} />)}
        {p.places.length > 0 && seed('place', `Place: ${chosenName.place}`, p.place !== null, <Mark kind="pin" />)}
        {seed('arrange', 'Arrange', false, <Mark kind="arrange" />)}
      </div>
    </div>
        {p.filtered && (
          // Clear (A31): one plain button at the head of the canvas while anything narrows the grid, with the count beside the word.
          <button type="button" className="v2-clear" onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()} onClick={p.onClear} aria-label={`Clear. ${p.count} ${p.count === 1 ? 'work' : 'works'} shown, show every work`} title="Show every work" data-wander-clear>
            <svg viewBox="0 0 12 12" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" /></svg>
            <span>Clear</span>
            <span className="v2-clear-count" data-wander-shown>{p.count}</span>
          </button>
        )}
    <div className="v2-dock" data-wander-dock onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
      <div className="v2-dock-bar">
        <SeriesRow series={p.series} group={p.group} onGroup={p.onGroup} />
        <span aria-hidden="true" className="v2-dock-sep" />
        {/* Select, as in a photo library (A35): on, a touch on a work collects it; Done turns it off. */}
        <button type="button" className="v2-select" aria-pressed={p.collecting} data-wander-select onClick={() => { setTray(null); p.onCollecting(!p.collecting); }}>
          {p.collecting ? 'Done' : 'Select'}
        </button>
        {p.kept > 0 && (
          // The works you hold (A32): one touch shows only those, another shows every work again.
          <button
            type="button"
            className="v2-seed v2-seed-kept"
            aria-label={`Saved: ${p.kept} ${p.kept === 1 ? 'work' : 'works'}. ${p.show === 'held' ? 'Show every work' : 'Show only these'}`}
            title={p.show === 'held' ? 'Show every work' : 'Show only the works you saved'}
            aria-pressed={p.show === 'held'}
            data-wander-kept-seed
            onClick={() => {
              setTray(null);
              p.onShow(p.show === 'held' ? 'all' : 'held');
            }}
          >
            <span aria-hidden="true" className="v2-tick" />
            <span className="v2-kept-count">{p.kept}</span>
          </button>
        )}
        {p.kept > 0 && (
          // The held works, side by side in a room (H14: "to compare them and to see them in your house").
          <Link to={p.roomHref} className="v2-seed" aria-label="Compare the works you saved and see them in a room" title="See them in a room" data-wander-room>
            <Mark kind="room" />
          </Link>
        )}
      </div>
      <p className="sr-only" aria-live="polite">{`${p.count} ${p.count === 1 ? 'work' : 'works'}`}</p>
    </div>
    </>
  );
};

export default WanderDock;
