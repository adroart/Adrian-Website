import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';

import type { Artwork } from '../../../types';
import { piecePath } from '../../../utils/pieceSlug';
import ArtImage from '../../ArtImage';
import GlobeCanvas, { useGlobeLights, type GlobeHandle } from '../foundation/globe/GlobeCanvas';
import { PULLBACK_CENTRE, standingFrame } from '../foundation/globe/renderer';
import GlobeZoom from '../foundation/globe/GlobeZoom';
import HonestLabel from '../foundation/HonestLabel';
import MeasuredRule from '../foundation/MeasuredRule';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { altFor, displayTitle, metaLine } from '../workDisplay';
import FormingParticles, { type FormingHandle } from './FormingParticles';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** R39: the share of the scroll the movement takes; the rest is the globe held still (see .v2-pullback height). */
const HOLD = 0.78;
/** On a phone the words beside the piece take turns until this point of the movement. */
const TALK_END = 0.13;
/** Extra scroll on a phone, in screens, given to those words alone so each can be read (.v2-pullback[data-reads] is taller by the same). */
const READ_ROOM = 1.6;
/** Extra scroll, in screens, for the globe told one line at a time (`telling`); .v2-pullback[data-tells] is taller by the same. */
const TELL_ROOM = 1.3;
/** The point of the held movement where that scroll is spent: the globe is whole and its box has arrived. */
const TELL_AT = 0.955 * HOLD;
/**
 * Extra scroll, in screens, at the end: the globe is gone into, down to the lights at the piece's place, and the works
 * open out of them (Adrian, 30 December 2026: "it should be moving into the grid of pieces"). OpeningField lies over
 * these screens and follows the same scroll; `.v2-pullback` is taller by the same (--leave in master.css).
 */
export const LEAVE_ROOM = 1.3;
/** R41: degrees a second the held globe turns on its own, and degrees for the whole held scroll. */
const DRIFT = 2.4;
const HELD_TURN = 18;
const ramp = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
const ease = (v: number) => v * v * (3 - 2 * v);

/**
 * "One piece", as the pull back (Adrian, 16 December 2026, number 7). The
 * screen is only the piece. As people scroll, the view pulls away until the
 * piece is one light on the globe, and the web of grid lines joining every
 * work appears. Nothing is drawn from the piece to the globe: the connection
 * is the movement. With reduced motion there is no pull back: the piece, then
 * the still globe beneath it.
 */
const PullBack: React.FC<{
  work: Artwork;
  heightCm: number | null;
  /** H14: what the piece features, beside it on the first frame (wide screens). */
  left?: React.ReactNode;
  /** H14: buy it now or begin yours, beside it on the first frame (wide screens). */
  right?: React.ReactNode;
  /** R21: a same-origin picture of the piece (its cut-out); when given, the piece forms out of particles as the section scrolls in. */
  forming?: string | null;
  /**
   * Adrian 17 Dec: the two sides hang beside the piece like three works on one wall,
   * each a quiet wall plate between two hairlines level with the art's top and foot, equally spaced from it (02:59).
   */
  hang?: boolean;
  /** Adrian 17 Dec, 03:07: as the piece becomes its light, the Atlas tells its story here, high over the globe. */
  ending?: React.ReactNode;
  /** The globe broken down for someone new, one short line after another, before `ending` (Adrian, 28 December). */
  telling?: string[];
  /** What the piece is, in a few words under its name where the name stands alone above it (phones). */
  kind?: string;
  /** The piece as its own cut-out, with no ground around it, where the scene follows a dark page (the making, P48). */
  picture?: string;
  /** Laid over the picture, in its own box: the crystals the piece carries from the making (24 Dec). */
  over?: React.ReactNode;
}> = ({ work, heightCm, left, right, forming, hang = true, ending: atlas, telling, kind, picture, over }) => {
  const reduced = useReducedMotion();
  const who = { id: work.id, title: displayTitle(work) };
  const globe = useGlobeLights(who);
  const at = globe.lights[globe.focus];
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const piece = useRef<HTMLDivElement>(null);
  const globeWrap = useRef<HTMLDivElement>(null);
  const before = useRef<HTMLDivElement>(null);
  const after = useRef<HTMLDivElement>(null);
  const told = useRef<HTMLOListElement>(null);
  const zoomRef = useRef<HTMLDivElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);
  const sides = useRef<HTMLDivElement[]>([]);
  const handle = useRef<GlobeHandle | null>(null);
  const grains = useRef<FormingHandle | null>(null);
  const grainsCanvas = useRef<HTMLDivElement>(null);
  const pieceInner = useRef<HTMLDivElement>(null);

  // Framed looks are for wide screens; a phone keeps the way in beneath the piece.
  const [wide, setWide] = React.useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 64rem)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 64rem)');
    const on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const hung = hang && wide;

  // The framed sides line up with the art itself (not its box), so they hang at its height.
  useEffect(() => {
    if (!hung) return undefined;
    const fit = () => {
      const img = pieceInner.current?.querySelector('img');
      const host = piece.current;
      if (!img || !host || !img.naturalWidth) return;
      const ar = img.naturalWidth / img.naturalHeight;
      const w = Math.min(img.clientWidth, img.clientHeight * ar);
      host.style.setProperty('--art-w', `${w.toFixed(1)}px`);
      host.style.setProperty('--art-h', `${(w / ar).toFixed(1)}px`);
      // The two boxes stand the same height, so their tops and feet line up.
      const bodies = sides.current.map((el) => el?.querySelector<HTMLElement>('.v2-hang-body')).filter((el): el is HTMLElement => !!el);
      bodies.forEach((b) => { b.style.minHeight = ''; });
      const tallest = Math.max(...bodies.map((b) => b.offsetHeight));
      bodies.forEach((b) => { b.style.minHeight = `${tallest}px`; });
    };
    const img = pieceInner.current?.querySelector('img');
    img?.addEventListener('load', fit);
    window.addEventListener('resize', fit);
    fit();
    const t = window.setInterval(fit, 500);
    const stop = window.setTimeout(() => window.clearInterval(t), 6000);
    return () => { img?.removeEventListener('load', fit); window.removeEventListener('resize', fit); window.clearInterval(t); window.clearTimeout(stop); };
  }, [hung]);

  // R41: while the globe is held it turns slowly on its own, a little more as you scroll through the hold,
  // and unwinds when you scroll back so the piece still lands on its own light.
  const held = useRef(0);
  const gone = useRef(false);
  useEffect(() => {
    if (reduced) return undefined;
    let raf = 0;
    let last = 0;
    let turned = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      // 23 Dec: once the globe starts to leave, it stops turning, so it costs nothing while the works arrive.
      if (gone.current) { raf = requestAnimationFrame(tick); return; }
      const h = held.current;
      const want = h > 0 ? turned + DRIFT * dt : 0;
      const goal = Math.max(want, h * HELD_TURN);
      const step = h > 0 ? goal - turned : -Math.min(turned, Math.max(0.6, turned * 0.12));
      if (Math.abs(step) > 1e-4) { handle.current?.turn(step); turned += step; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduced]);

  const reads = Boolean(right) && !wide;
  const tells = Boolean(telling?.length);
  useEffect(() => {
    if (reduced) return undefined;
    let raf = 0;
    const apply = () => {
      raf = 0;
      const s = section.current;
      const st = stage.current;
      if (!s || !st) return;
      const leaveRoom = LEAVE_ROOM * (window.innerHeight || 1);
      const travel = s.offsetHeight - st.offsetHeight - leaveRoom;
      const stickyTop = parseFloat(getComputedStyle(st).top) || 0;
      const top = s.getBoundingClientRect().top;
      // R39 (Adrian 19 Dec): once the globe has risen and its story has arrived, it pauses. The whole
      // movement runs over the first HOLD of the scroll, then the globe holds still for the rest, while
      // the works begin to rise in behind it.
      // Adrian 27 Dec: these words are what brings people in, so on a phone they get scroll of their own
      // and everything after them keeps the pace it had.
      const room = reads ? READ_ROOM * (window.innerHeight || 1) : 0;
      const tellRoom = tells ? TELL_ROOM * (window.innerHeight || 1) : 0;
      const moving = travel - room - tellRoom;
      const read = TALK_END * HOLD * moving;
      const scrolled = stickyTop - top;
      const toTelling = scrolled - room;
      const tellFrom = TELL_AT * moving;
      const tell = tells ? clamp01((toTelling - tellFrom) / tellRoom) : 1;
      const moved = scrolled < read + room ? scrolled * (read / (read + room)) : toTelling < tellFrom ? toTelling : Math.max(tellFrom, toTelling - tellRoom);
      const raw = moving > 0 ? clamp01(moved / moving) : 0;
      const progress = clamp01(raw / HOLD);
      // R41 (Adrian 19 Dec 14:22, "it feels like it could be frozen"): the held globe keeps turning.
      held.current = Math.max(ramp(raw, HOLD, 1), tells ? 0.4 * tell : 0);
      // Adrian, 16 December 2026 (A40): the movement never stops. While the
      // section is still scrolling into view the map is already fading in
      // beneath the piece. Then, in order (his 11:59 note): the map holds, the
      // boxes beside the piece fade out, the art shrinks, and only then does
      // the map pull back to the globe.
      const vh = window.innerHeight || 1;
      const approach = clamp01((vh - top) / Math.max(1, vh - stickyTop));
      const flow = 0.3 * approach + 0.7 * progress;
      const e = ease(ramp(progress, 0.36, 0.9));
      // R21: formless into form. The piece gathers out of particles while the
      // section arrives, then its photograph takes over, before anything shrinks.
      // R24: the forming starts at the top of the page, over the film, and is
      // whole by the time the frame settles, so it is seen the whole way down.
      const pageTop = top + window.scrollY;
      const arrival = clamp01(window.scrollY / Math.max(1, pageTop - stickyTop));
      const formed = forming ? Math.max(ramp(arrival, 0, 0.94), ramp(progress, 0, 0.02)) : 1;
      if (forming) {
        grains.current?.set(formed);
        if (grainsCanvas.current) grainsCanvas.current.style.opacity = String(1 - ramp(formed, 0.9, 1));
        // 05:27: the photograph only takes over once the dust has filled the whole shape, so the rectangle shows last.
        if (pieceInner.current) {
          // 05:52: the photograph opens from the middle outward through a soft oval, so its
          // rectangle is the last thing to show, not one fade of the whole box.
          const open = ramp(formed, 0.84, 1);
          const el = pieceInner.current;
          el.style.opacity = String(ramp(formed, 0.84, 0.9));
          const mask = open >= 1 ? '' : `radial-gradient(ellipse 72% 72% at 50% 47%, #000 ${(open * 120 - 20).toFixed(1)}%, transparent ${(open * 120 + 20).toFixed(1)}%)`;
          el.style.maskImage = mask;
          el.style.setProperty('-webkit-mask-image', mask);
        }
      }
      // The planet draws back while the art shrinks, and the art lands on its own light (at Bali for the studio's works).
      const pull = ramp(progress, 0.36, 0.86);
      if (piece.current) {
        const sh = st.offsetHeight || 1;
        // It reaches its light while still shrinking, so it never hangs above the rim.
        // While held it grows a touch (never stretched: one scale for both sides), so the frame is never still.
        const dy = (standingFrame(st.offsetWidth || 1, sh, pull).lightY - sh * PULLBACK_CENTRE) * clamp01(e * 2.5);
        piece.current.style.transform = `translate(-50%, calc(-50% + ${dy.toFixed(1)}px)) scale(${Math.max(0.004, Math.pow(0.012, e) * (1 + 0.05 * ramp(progress, 0, 0.36)))})`;
        piece.current.style.opacity = String(1 - ramp(progress, 0.86, 0.97));
        piece.current.style.pointerEvents = progress > 0.36 ? 'none' : '';
      }
      if (globeWrap.current) {
        // The planet rises from the foot of the frame as the section arrives,
        // quiet behind the piece and its two columns, then comes full as they fade.
        // R35 (19 Dec): below desktop the piece and its panels stand alone on the dark; the planet only
        // rises when Metamorphosis starts to shrink into it, so nothing sits over it while it is held.
        const rise = wide ? ease(ramp(flow, 0.02, 0.42)) : ease(ramp(progress, 0.3, 0.5));
        globeWrap.current.style.setProperty('--rise', rise.toFixed(3));
        globeWrap.current.style.opacity = String(wide ? 0.25 + 0.75 * ease(ramp(flow, 0.04, 0.4)) : ease(ramp(progress, 0.3, 0.46)));
      }
      const fade = String(1 - ramp(progress, 0.2, 0.36));
      // Adrian 17 Dec, 03:07: the name comes at its own moment, not with the dust. The two sides arrive
      // as the piece forms; the name settles in after them, once the photograph is whole and the page moves.
      if (before.current) {
        const named = Math.min(ramp(formed, 0.96, 1), ramp(progress, 0.005, 0.09));
        // Site review 23 Dec: on a phone the name stays with the piece until the piece itself begins to go.
        const kept = wide ? Number(fade) : 1 - ramp(progress, 0.3, 0.4);
        before.current.style.opacity = String(Math.min(kept, named));
        before.current.style.setProperty('--named', named.toFixed(3));
      }
      if (captionRef.current) captionRef.current.style.opacity = fade;
      // R33 (19 Dec): on a phone the making comes after the piece, in the same place at its foot:
      // first the lines about the piece, then how it is made, then both fade with the pull back.
      const keep = wide ? Number(fade) : 1 - ramp(progress, 0.3, 0.38);
      sides.current.forEach((side, k) => {
        if (!side) return;
        // 18 December (how it fits together): the piece lands first, then its two sides arrive with it, not before it.
        // 23 Dec: on a phone the two never show at once; the words leave before the making arrives.
        const turn = wide ? 1 : k === 0 ? ramp(progress, 0.165, 0.2) : 1 - ramp(progress, 0.12, 0.155);
        side.style.opacity = String(Math.min(keep, ramp(formed, 0.86, 1), turn));
        // Adrian 17 Dec: while the piece is held the page must not feel stuck. The two
        // columns drift gently as you scroll, and the lines beside the piece arrive one by one as it forms.
        side.style.setProperty('--hold', ramp(progress, 0, 0.36).toFixed(3));
        // On a phone the lines take turns above the way in, one at a time, while the piece is held.
        side.style.setProperty('--talk', ramp(progress, 0.01, wide ? 0.24 : TALK_END).toFixed(3));
        side.style.setProperty('--formed', formed.toFixed(3));
        side.style.pointerEvents = (wide ? progress > 0.26 : turn < 0.5 || keep < 0.5) || formed < 0.9 ? 'none' : '';
      });
      // 30 December: the globe never slides off the page. It holds its place and is gone into, and the works open out of its lights.
      const leave = clamp01((scrolled - travel) / leaveRoom);
      gone.current = leave > 0;
      handle.current?.dive(ramp(leave, 0.06, 0.8));
      if (zoomRef.current) {
        const whole = Math.min(ramp(progress, 0.97, 1), 1 - ramp(leave, 0, 0.06));
        zoomRef.current.style.opacity = whole.toFixed(3);
        zoomRef.current.style.visibility = whole > 0 ? 'visible' : 'hidden';
      }
      if (after.current) {
        // 03:07: as the piece fades into its light, the story of the Atlas arrives. R39: below the globe, not over it.
        // The story steps aside before the globe is gone into, so nothing ever lies over it.
        after.current.style.opacity = String(Math.min(ramp(progress, 0.8, 0.95), 1 - ramp(leave, 0, 0.12)));
        // First the globe in a few short lines, one at a time; then they give their place to his words.
        const turn = ramp(tell, 0.76, 0.86);
        if (told.current) {
          told.current.style.setProperty('--tell', tell.toFixed(3));
          told.current.style.opacity = String(1 - ramp(tell, 0.7, 0.78));
          told.current.style.visibility = tell < 0.78 ? '' : 'hidden';
        }
        after.current.style.setProperty('--turn', turn.toFixed(3));
        after.current.dataset.turn = turn > 0.5 ? 'words' : 'telling';
        after.current.style.setProperty('--arrive', ramp(progress, 0.8, 0.95).toFixed(3));
        // R39: the globe lifts as its story arrives beneath it, so the box only meets its lower edge.
        globeWrap.current?.style.setProperty('--settle', atlas ? (ease(ramp(progress, 0.78, 0.96)) * (1 - ease(ramp(leave, 0, 0.2)))).toFixed(3) : '0');
        after.current.style.visibility = progress > 0.78 && leave < 0.12 ? 'visible' : 'hidden';
      }
      // 23 Dec (Adrian: choppy going back up): the Earth is never faded. It simply scrolls away. Fading it
      // made the browser drop the globe's drawing surface, and rebuilding it on the way back up stalled the page.
      st.style.opacity = '';
      st.style.pointerEvents = leave > 0.4 ? 'none' : '';
      s.dataset.progress = progress.toFixed(2);
      // R21: the piece stands above the curve of the planet (his Metamorphosis
      // look A); the planet turns in as the section arrives, then rises and
      // draws back to the whole globe while the art shrinks into its light.
      handle.current?.setProgress(pull, approach);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [reduced, forming, atlas, wide, reads, tells]);

  const caption = (
    <p className="v2-data text-v2-ink-muted text-center">
      <Link to={piecePath(work)} className="hover:text-v2-ink">{displayTitle(work)}</Link> · {metaLine(work)}
    </p>
  );
  const ending = (
    <>
      <p className="v2-data text-v2-ink-muted">{at?.kind === 'studio' ? 'Its light · the studio, Bali' : `Its light · ${at?.label ?? ''}`}</p>
      <p className="font-body text-base md:text-lg text-v2-ink max-w-[40ch]">Every work is a light on the globe, and each one warms the land around it.</p>
      <Link to="/atlas" className="v2-link font-body text-sm">Explore the Atlas</Link>
      {globe.sample && <HonestLabel kind="placeholder">Sample lights on the preview, not real placements</HonestLabel>}
    </>
  );

  const lines = tells && (
    <ol ref={told} className="v2-telling" data-telling>
      {telling!.map((line, i) => <li key={line} style={{ '--i': i } as React.CSSProperties}>{line}</li>)}
    </ol>
  );

  const sideColumns = (
    <>
      {left && (
        <div ref={(el) => { if (el) sides.current[0] = el; }} className="v2-pullback-side v2-pullback-left" data-pullback-side="left" data-pullback-sides-narrow={wide ? undefined : ''}>
          <div className="v2-hang-body v2-plate">{left}</div>
        </div>
      )}
      {right && (
        <div ref={(el) => { if (el) sides.current[1] = el; }} className="v2-pullback-side v2-pullback-right" data-pullback-side="right">
          <div className="v2-hang-body v2-plate">{right}</div>
        </div>
      )}
    </>
  );

  if (reduced) {
    return (
      <section aria-labelledby="featured-heading" className="max-w-7xl mx-auto px-5 md:px-8 pt-16 pb-10" data-pullback="still">
        <h2 id="featured-heading" className="v2-heading text-center">{displayTitle(work)}</h2>
        <div className="mt-8 flex items-stretch justify-center gap-4">
          <MeasuredRule cm={heightCm} className="py-6" />
          <Link to={piecePath(work)} className="block w-full max-w-[640px]">
            <ArtImage publicId={work.coverImage} alt={altFor(work)} variant="gallery" className="max-h-[70svh] w-full object-contain" />
          </Link>
        </div>
        <div className="mt-4">{caption}</div>
        {(left || right) && <div className="mt-10 flex flex-col md:flex-row md:justify-between gap-10">{left}{right}</div>}
        <GlobeCanvas mode="pullback" work={who} className="v2-still-globe mt-12" ref={(h) => { if (h) h.setProgress(1); }} />
        <div className="mt-6 flex flex-col items-center text-center gap-3">{lines}{atlas ?? ending}</div>
      </section>
    );
  }

  return (
    <section ref={section} aria-labelledby="featured-heading" className="v2-pullback" data-reads={reads ? '' : undefined} data-tells={tells ? '' : undefined} data-pullback="scroll" data-frame={hung ? 'tag' : undefined}>
      <div ref={stage} className="v2-pullback-stage">
        <div ref={globeWrap} className="v2-pullback-globe">
          <GlobeCanvas ref={handle} mode="standing" work={who} className="v2-globe-fill" />
        </div>
        <div ref={zoomRef} className="v2-pullback-zoom" style={{ opacity: 0, visibility: 'hidden' }}><GlobeZoom globe={handle} /></div>
        {forming && typeof document !== 'undefined' && createPortal(
          <div ref={grainsCanvas} className="v2-forming-overlay">
            <FormingParticles ref={grains} src={forming} target={pieceInner} className="w-full h-full" />
          </div>,
          document.body,
        )}
        <div ref={before} className="absolute inset-x-0 top-6 md:top-8 px-5 v2-pullback-name" style={{ opacity: 0 }}>
          <h2 id="featured-heading" className="v2-heading text-center" data-forming-clear>{displayTitle(work)}</h2>
          {kind && !wide && <p className="v2-data text-v2-ink-muted text-center mt-1">{kind}</p>}
        </div>
        <div ref={piece} className="v2-pullback-piece" data-pullback-piece>
          <div ref={pieceInner} className="relative">
            <MeasuredRule cm={heightCm} className="absolute right-full mr-3 md:mr-5 inset-y-0 py-4" />
            <Link to={piecePath(work)} className="block">
              {picture
                ? <span className="relative block"><img src={picture} alt={altFor(work)} className="w-full max-h-[60svh] object-contain" />{over}</span>
                : <ArtImage publicId={work.coverImage} alt={altFor(work)} variant="gallery" className="w-full max-h-[60svh] object-contain" />}
            </Link>
          </div>
          {/* Framed: the sides hang inside the piece's own frame of reference, so the three grow together and stay level. */}
          {hung && sideColumns}
        </div>
        {!hung && sideColumns}
        <div ref={captionRef} className={`absolute inset-x-0 bottom-6 md:bottom-8 px-5${right ? ' v2-pullback-caption-wide' : ''}`} data-pullback-caption>
          {caption}
        </div>
        <div ref={after} className={atlas ? 'v2-pullback-atlas invisible opacity-0' : 'absolute inset-x-0 bottom-6 md:bottom-10 px-5 flex flex-col items-center text-center gap-2 invisible opacity-0'} data-pullback-ending>
          {lines}
          {atlas ?? ending}
        </div>
      </div>
    </section>
  );
};

export default PullBack;
