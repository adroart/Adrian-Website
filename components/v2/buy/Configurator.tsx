import StatusLine from '../foundation/StatusLine';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { splitSizes } from '../../../data/v2/builtSizes';
import { customLabel, customQuote, longestSide, rangeWords, TALK_FROM_USD } from '../../../data/v2/customPrice';
import { CUSTOM_SIZE, sizeChoicesFor, type SizeChoice } from '../../../data/v2/sizes';
import { useOriginals } from '../../../hooks/useOriginals';
import type { Artwork } from '../../../types';
import { formatPrice } from '../../../utils/formatPrice';
import { cardInSearch, inquiryHref, withCard } from '../../../utils/inquiryLink';
import { addOnsFor, type AddOn, type AddOnKey } from '../../../utils/addOns';
import { FINISHES, offersFinish, stainedPrice, type Finish } from '../../../utils/finish';
import { availabilityFor, ONE_SIZE, type PublicOriginal } from '../../../utils/originals';
import { isHeld } from '../../../utils/v2/held';
import { useHeld } from '../foundation/useHeld';
import { useZoomNavigate } from '../foundation/zoomNavigate';
import { useReducedMotion } from '../foundation/useReducedMotion';
import OnYourWall from './OnYourWall';
import { pieceFacts } from '../piece/pieceFacts';

/**
 * The one way to have a piece, shared by the piece page and the opening
 * (Adrian, 16 December 2026, H14: "The ability to buy or begin the commission
 * and when you are beginning it pick and select what it is you want and watch
 * the prices increase are very important. I don't want text links below it
 * like commission a piece like these or see it in your space.").
 *
 * One list of sizes in plain view (H40): the actual piece in the photograph
 * first, said to be the original and here now, then every other size, then
 * Custom, made once the visitor pays. The button says which: Buy this one, or
 * Begin yours. Choosing a size moves one total: the price counts to the new
 * figure, and the piece still to come fills in from a faint drawing. Custom
 * opens a slider for how big, and its action begins the commission with that
 * size. Prices are the published ones (S1); a size without one reads On request. Custom follows the piece's own
 * listed prices by area and is always a range, until it no longer fits a sheet of plywood or reaches about $10,000: then the visitor
 * arranges a call or contacts Adrian (H38, data/v2/customPrice.ts). Nothing reads available without a counted
 * original (S2).
 */

/** How soon a piece on hand is with you. Anything made is timed in the conversation, never promised here (Adrian, 24 December 2026, S17). */
export const READY_IN = 'About two weeks';
/** The largest custom size the slider offers, in cm. */
export const CUSTOM_MAX_CM = 300;

/** The smallest custom size: a step past the largest real size. */
export function customMinCm(choices: SizeChoice[]): number {
  const big = Math.max(0, ...choices.map((c) => c.cm ?? 0));
  return Math.max(30, Math.ceil((big + 10) / 10) * 10);
}

/** Past a sheet of plywood or about $10,000 (H38), in Adrian's words: "arrange a call or contact artist directly". Waits for his yes. */
export const TALK_WORDS = { action: 'Contact Adrian', note: 'Arrange a call or write directly' } as const;

export type ConfigPath = 'now' | 'make' | 'custom' | 'talk' | 'none';

export interface ConfigState {
  path: ConfigPath;
  /** The action's words. Null when there is nothing to buy (with its caretaker). */
  action: string | null;
  href: string | null;
  price: number | null;
  /** A size of the visitor's own is always a range (H38): `price` is where it starts and this is where it ends. */
  priceTo?: number;
  /** What the extras are priced by, for a size of the visitor's own. */
  extrasBy?: string;
  /** Made for the visitor, so painted or stained is theirs to choose (H39). */
  finishes?: boolean;
  /** The size as the visitor reads it. */
  label: string;
  /** Under the action: where the piece is, or how long it takes. */
  note: string;
}

/** What the one action says and does for a chosen size. Pure, so tests can read it. */
export function configFor(
  art: Artwork,
  size: string,
  customCm: number,
  originals: PublicOriginal[] | null,
  loaded: boolean,
  finish: Finish = 'painted',
): ConfigState {
  const finishes = offersFinish(art);
  const stained = finishes && finish === 'stained';
  const withFinish = (href: string) => (stained ? href.replace(/(#|$)/, '&finish=stained$1') : href);
  const choices = sizeChoicesFor(art);
  const { now } = splitSizes(art, choices, loaded ? originals : null);
  const chosen = choices.find((c) => c.size === size);
  if (size === CUSTOM_SIZE) {
    const quote = customQuote(art, customCm, finish);
    const label = quote ? customLabel(quote) : `${customCm} cm`;
    const href = withFinish(`/commission/personal?${new URLSearchParams({ piece: art.id, size: label }).toString()}#conversation`);
    if (quote?.talk) return { path: 'talk', action: TALK_WORDS.action, href, price: null, label, note: TALK_WORDS.note };
    return { path: 'custom', action: 'Begin yours', href, finishes: finishes && !!quote?.range, price: quote?.range?.low ?? null, ...(quote?.range && quote.range.high > quote.range.low ? { priceTo: quote.range.high } : {}), label, ...(quote ? { extrasBy: longestSide(quote) } : {}), note: quote?.range ? 'Made to order' : 'Adrian replies with the price' };
  }
  const built = now.find((c) => c.size === size);
  const facts = pieceFacts(art, size, originals, loaded);
  const label = chosen?.label ?? art.dimensions ?? 'One size';
  const sizeParam = size === ONE_SIZE ? undefined : size;
  if (built) {
    return { path: 'now', action: 'Buy this one', href: inquiryHref({ pieceId: art.id, size: sizeParam, purchase: true, availability: facts.status.label }), price: facts.price ?? null, label, note: built.where };
  }
  if (facts.status.kind === 'collected') {
    return { path: 'none', action: null, href: null, price: null, label, note: 'With its keeper' };
  }
  if (facts.status.kind === 'made_to_order' || chosen?.origin === 'series') {
    const price = facts.price ?? null;
    const offered = finishes && price != null && !!sizeParam;
    const href = inquiryHref({ pieceId: art.id, size: sizeParam, purchase: true, availability: 'Made to order' });
    return { path: 'make', action: 'Begin yours', href: offered ? withFinish(href) : href, price: offered && stained ? stainedPrice(price) : price, finishes: offered, label, note: facts.status.label };
  }
  // An original that has not been counted (S2): the visitor asks first. The line under the button says why.
  return { path: 'make', action: 'Ask for this one', href: inquiryHref({ pieceId: art.id, size: sizeParam, purchase: true, availability: facts.status.label }), price: facts.price ?? null, label, note: facts.status.label };
}

/**
 * Crystals, a frame and light are priced by size, so a piece whose size is not written down offers none: the
 * smallest size's price would be a guess (S1), and a $9,000 framed piece was offering a $40 frame (walk of 29 December 2026).
 */
export function sizedAddOns(art: Artwork, sizeStr: string): AddOn[] {
  return /\d/.test(sizeStr) ? addOnsFor(art, sizeStr) : [];
}

/**
 * The sizes that are not here now, in two groups: the original itself, when it has not been counted or is with
 * its keeper, and the sizes made for the visitor. One heading over both told people an original was made for them.
 */
export function notHere(art: Artwork, onPayment: SizeChoice[], originals: PublicOriginal[] | null): { original: SizeChoice[]; make: SizeChoice[] } {
  const isOriginal = (c: SizeChoice) => {
    if (c.origin !== 'own') return false;
    const { kind } = availabilityFor(art, c.size, originals);
    return kind !== 'made_to_order';
  };
  return { original: onPayment.filter(isOriginal), make: onPayment.filter((c) => !isOriginal(c)) };
}

/** The closed line above what can be added, naming only what this size takes: "Add crystals, a frame or light". */
export function extrasWords(extras: AddOn[]): string {
  const names = extras.map((a) => ({ crystals: 'crystals', woodFrame: 'a frame', illumination: 'light' })[a.key]);
  return `Add ${names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}` : names[0] ?? ''}`;
}

/** The chosen extras added to what a size costs. A size of the visitor's own that reaches about $10,000 with them becomes a conversation too (H38). */
export function withExtras(base: ConfigState, extras: AddOn[]): ConfigState {
  if (!extras.length || !base.href || base.price == null) return base;
  const added = extras.reduce((t, a) => t + a.price, 0);
  const total = base.price + added;
  const priceTo = base.priceTo ? base.priceTo + added : undefined;
  const [path, hash] = base.href.split('#');
  const href = `${path}&addons=${extras.map((a) => a.key).join(',')}${hash ? `#${hash}` : ''}`;
  if (base.path === 'custom' && (priceTo ?? total) >= TALK_FROM_USD) return { ...base, priceTo: undefined, path: 'talk', action: TALK_WORDS.action, note: TALK_WORDS.note, price: null, href };
  return { ...base, price: total, priceTo, href };
}

/** A price that counts to its new figure instead of jumping. */
function useCountTo(target: number | null, still: boolean): number | null {
  const [shown, setShown] = useState<number | null>(target);
  const from = useRef<number | null>(target);
  useEffect(() => {
    if (target === null || still || from.current === null) {
      from.current = target;
      setShown(target);
      return undefined;
    }
    const a = from.current;
    const b = target;
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 650);
      const e = 1 - Math.pow(1 - p, 3);
      const v = Math.round(a + (b - a) * e);
      from.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, still]);
  return shown;
}

const Configurator: React.FC<{
  art: Artwork;
  /** Controlled size (the piece page keeps it in the URL). Left out, the configurator keeps its own. */
  size?: string;
  chooseSize?: (size: string) => void;
  originals?: PublicOriginal[] | null;
  loaded?: boolean;
  /** The page wants the picture of the piece on a wall under the buying (a wide computer window shows it in the left column instead). */
  wall?: boolean;
  /** Told the custom size as it is chosen, so the picture on the left follows it too. */
  onCustomCm?: (cm: number) => void;
  className?: string;
}> = ({ art, size: sizeIn, chooseSize: chooseIn, originals: origIn, loaded: loadedIn, wall, onCustomCm, className = '' }) => {
  const fetched = useOriginals();
  const originals = origIn !== undefined ? origIn : fetched.originals;
  const loaded = loadedIn ?? fetched.loaded;
  const choices = useMemo(() => sizeChoicesFor(art), [art]);
  const { now, onPayment } = useMemo(() => splitSizes(art, choices, loaded ? originals : null), [art, choices, originals, loaded]);
  const { original, make } = useMemo(() => notHere(art, onPayment, loaded ? originals : []), [art, onPayment, originals, loaded]);
  const [ownSize, setOwnSize] = useState<string | null>(null);
  const size = sizeIn ?? ownSize ?? now[0]?.size ?? onPayment[0]?.size ?? CUSTOM_SIZE;
  const choose = (s: string) => (chooseIn ? chooseIn(s) : setOwnSize(s));

  // A visitor coming back from the wall brings the custom width they chose there (cm=, H36).
  const search = useLocation().search;
  const [broughtCm] = useState(() => { const v = Number(new URLSearchParams(search).get('cm')); return v > 0 ? Math.round(v) : null; });
  const min = Math.min(customMinCm(choices), broughtCm ?? Infinity);
  const max = Math.max(CUSTOM_MAX_CM, broughtCm ?? 0);
  const [customCm, setCustomCm] = useState(() => {
    if (broughtCm) return broughtCm;
    // It opens on a size that has a price where there is one, never straight on the conversation.
    const bigger = Math.min(CUSTOM_MAX_CM, Math.round((min * 1.2) / 10) * 10);
    return customQuote(art, bigger)?.talk ? min : bigger;
  });
  useEffect(() => setCustomCm((v) => Math.max(min, Math.min(max, v))), [min, max]);

  useEffect(() => onCustomCm?.(customCm), [customCm, onCustomCm]);

  const still = useReducedMotion();
  const [finish, setFinish] = useState<Finish>('painted');
  const base = configFor(art, size, customCm, originals, loaded, finish);
  // Crystals, a wood frame and light, the live site's own choices, prices and words (utils/addOns.ts). Offered
  // where the price is known.
  const [picked, setPicked] = useState<AddOnKey[]>([]);
  const extras = base.price != null && base.href ? sizedAddOns(art, size === CUSTOM_SIZE ? base.extrasBy ?? '' : size === ONE_SIZE ? art.dimensions ?? '' : size) : [];
  const chosenExtras = extras.filter((a) => picked.includes(a.key));
  const state = withExtras(base, chosenExtras);
  const toggle = (k: AddOnKey) => setPicked((ks) => (ks.includes(k) ? ks.filter((x) => x !== k) : [...ks, k]));
  const card = cardInSearch(art, search);
  const shown = useCountTo(state.price, still);
  const shownTo = useCountTo(state.priceTo ?? null, still);
  const held = useHeld();
  const sizeParam = size === ONE_SIZE || size === CUSTOM_SIZE ? undefined : size;
  // The piece itself travels to the page that asks for it (AskStage.tsx). A new tab, or no transition, is a plain link.
  const zoom = useZoomNavigate();
  const ask = (e: React.MouseEvent) => {
    if (!state.href || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    zoom(withCard(state.href, card), { way: 'step' });
  };
  // The page that asks is fetched while the visitor chooses, so the picture never waits for it.
  useEffect(() => { void import('../commission/PurchaseRequest'); void import('../commission/PersonalDoor'); }, []);
  const holding = isHeld(held.items, art.id, sizeParam);

  const priceOf = (c: SizeChoice) => pieceFacts(art, c.size, originals, loaded).price;

  // One list: the piece itself first where it can be had now, then its other sizes, then the visitor's own (H40).
  const row = (c: SizeChoice) => {
    const here = now.some((n) => n.size === c.size);
    // The sizes made for the visitor read at the finish chosen; an original keeps its own price.
    const p = c.origin === 'custom' ? null : finish === 'stained' && make.includes(c) ? configFor(art, c.size, 0, originals, loaded, finish).price : priceOf(c);
    const kept = c.origin !== 'custom' && availabilityFor(art, c.size, loaded ? originals : []).kind === 'collected';
    const said = here ? (c.origin === 'own' ? 'The original, here now' : 'Here now') : original.includes(c) ? 'The original' : null;
    return (
      <button key={c.size} type="button" className="v2-cfg-size" aria-pressed={c.size === size} onClick={() => choose(c.size)} data-config-size={c.size} data-config-now={here ? c.size : undefined}>
        <span className="flex flex-col gap-1 text-left">
          <span>{c.label}</span>
          {said && <span className="v2-cfg-sub" data-config-said>{said}</span>}
        </span>
        <span className="tabular-nums whitespace-nowrap">{c.origin === 'custom' ? 'Your own size' : kept ? 'With its keeper' : p != null ? formatPrice(p) : 'On request'}</span>
      </button>
    );
  };
  const rows = [...now, ...original, ...make];

  // What can be added stays one line until it is asked for, and says what has been chosen when it is closed again.
  const [adding, setAdding] = useState(false);
  const addWords = extrasWords(extras);
  const added = chosenExtras.reduce((t, a) => t + a.price, 0);

  return (
    <section id="make-it-yours" aria-label="Have this piece" className={`v2-cfg scroll-mt-24 ${className}`} data-configurator data-config-path={state.path}>
      <p className="v2-cfg-group" data-config-group="size">{rows.length > 1 ? 'Choose your size' : 'Size'}</p>
      {!loaded && now.length === 0 && <p className="v2-cfg-sub" data-config-checking>Checking the studio…</p>}
      <div role="group" aria-label="Choose your size" className="v2-cfg-sizes">{rows.map(row)}</div>

      {size === CUSTOM_SIZE && (
        <label className="v2-cfg-custom" data-config-custom>
          <span className="flex justify-between"><span>How big?</span><b className="tabular-nums" data-config-cm>{base.label}</b></span>
          <input
            type="range"
            min={min}
            max={max}
            step={broughtCm ? 1 : 5}
            value={customCm}
            onChange={(e) => setCustomCm(Number(e.target.value))}
            aria-label="Custom size in centimetres"
          />
        </label>
      )}

      {base.finishes && (
        <>
          <p className="v2-cfg-group" data-config-group="finish">Finish</p>
          <div role="group" aria-label="Finish" className="v2-cfg-sizes">
            {FINISHES.map((f) => {
              const c = configFor(art, size, customCm, originals, loaded, f.value);
              return (
                <button key={f.value} type="button" className="v2-cfg-size" aria-pressed={finish === f.value} onClick={() => setFinish(f.value)} data-config-finish={f.value}>
                  <span>{f.label}</span>
                  <span className="tabular-nums">{c.price != null ? rangeWords({ low: c.price, high: c.priceTo ?? 0 }) : ''}</span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {extras.length > 0 && (
        <div className="v2-cfg-sizes" data-config-addons>
          <button type="button" className="v2-cfg-size v2-cfg-add" aria-expanded={adding} onClick={() => setAdding((v) => !v)} data-config-add>
            <span className="text-left">{addWords}</span>
            <span className="tabular-nums whitespace-nowrap">{added > 0 ? `+${formatPrice(added)}` : ''} <span aria-hidden="true">{adding ? '−' : '+'}</span></span>
          </button>
          {adding && extras.map((a) => (
            <button key={a.key} type="button" className="v2-cfg-size" aria-pressed={picked.includes(a.key)} onClick={() => toggle(a.key)} data-config-addon={a.key}>
              <span className="flex flex-col gap-1 text-left">
                <span>{a.label}</span>
                {a.note && <span className="v2-cfg-sub">{a.note}</span>}
              </span>
              <span className="tabular-nums">+{formatPrice(a.price)}</span>
            </button>
          ))}
        </div>
      )}

      <div className="v2-cfg-total">
        {state.action && state.href ? (
          <Link to={withCard(state.href, card)} className="v2-cfg-go" data-config-go onClick={ask}>
            <span>{state.action}</span>
            <span className="v2-price-words tabular-nums" data-config-price>{shown != null ? rangeWords({ low: shown, high: state.priceTo && shownTo ? shownTo : 0 }) : ''}</span>
          </Link>
        ) : (
          <p className="v2-cfg-sub">{state.note}</p>
        )}
        {state.action && (
          <div className="flex items-center justify-between gap-4">
            <span className="v2-cfg-sub" data-config-note aria-live="polite">
              {/* Adrian 15:17: the status is said once, here, under the button (it used to repeat in the details). */}
              {state.path === 'now' ? <span data-status="available">{`${state.note} · ${READY_IN}`}</span> : size === CUSTOM_SIZE ? `${state.label} · ${state.note}` : <StatusLine art={art} size={size} originals={originals} loaded={loaded} prefix={`${state.label} · `} />}
            </span>
            <button
              type="button"
              className="v2-cfg-hold"
              aria-pressed={holding}
              onClick={() => (holding ? held.release(art.id, sizeParam) : held.hold(art.id, sizeParam))}
              data-hold
            >
              {/* In a gallery "hold" means reserved, and this only keeps it on the visitor's own list. */}
              {holding ? 'Saved' : 'Save'}
            </button>
          </div>
        )}
      </div>
      {wall && <div className="xl:hidden mt-6"><OnYourWall size={size} art={art} customCm={customCm} /></div>}
    </section>
  );
};

export default Configurator;
