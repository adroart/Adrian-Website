import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import type { Artwork } from '../../../types';
import { piecePath } from '../../../utils/pieceSlug';
import type { WallThread } from '../../../utils/pieceWall';
import { GlowDot } from '../../collector/glowDot';
import ArtImage from '../../ArtImage';
import GlobeCanvas from '../foundation/globe/GlobeCanvas';
import { atlasLightPath } from '../foundation/v2Paths';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { altFor, displayTitle } from '../workDisplay';

/*
 * What someone sees the moment they scan the card beside a piece (Adrian,
 * 20 December 2026): "You get one chance, someone scans this and you want them
 * to be really excited about interacting with it, sharing their energy into
 * it, understanding the project. Maybe wanting to go deeper into the project or
 * even get one themselves. This is not done through words necessarily." Then:
 * "They might not really even have to see the picture in a big way... It's
 * like a treasure that they found since they scanned it and no one's gonna
 * read a book."
 *
 * So: a few screens, one line each, tapped through like a story. A light
 * found in the dark; the planet with every piece a light on it; the words
 * others have fed it rising like embers; then their own turn, a hold that
 * feeds the light, with words if they want; then the ways deeper. Skip goes
 * straight to the fire. With reduced motion nothing moves; every screen still
 * reads.
 *
 * Every line here is drafted, not Adrian's yet (FOUND).
 */

export const FOUND = {
  skip: 'Skip to its fire',
  tap: 'Tap to go on',
  found: 'You found a light.',
  grid: 'Every piece Adrian makes is a light on Earth.',
  gridUnder: 'Each one fed by the people who love it.',
  fed: 'Others have fed this one.',
  unfed: 'Nobody has fed this one yet.',
  you: 'Now you.',
  hold: 'Hold to feed it',
  held: 'It holds a little of you now.',
  words: 'Leave it a few words',
  wordsHint: 'What would you like it to hold?',
  place: 'Place them',
  placeSignIn: 'Sign in to place them',
  notNow: 'Not now',
  placed: 'Your words are in it now, for as long as it exists.',
  deeper: 'Go deeper',
  piece: 'This piece',
  pieceLine: 'Its story and how it was made',
  theGrid: 'The grid',
  theGridLine: 'Every light, and what they hold',
  own: 'One of your own',
  ownLine: 'Every work, and pieces made for you',
  follow: 'Follow Adrian',
  followLine: 'Instagram · @adrianrasmussen',
  share: 'Bring someone here',
  read: 'Read its fire',
};

const ADRIAN_INSTAGRAM = 'https://www.instagram.com/adrianrasmussen';
const HOLD_MS = 2200;
const STEPS = 5;

const cssVar = (name: string, fallback: string) =>
  (typeof document !== 'undefined' && getComputedStyle(document.documentElement).getPropertyValue(name).trim()) || fallback;

/** Embers rising toward the middle: `level` (0 to 1) is how many, and how fast. */
const Embers: React.FC<{ level: number; toward?: 'up' | 'centre' }> = ({ level, toward = 'up' }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const amount = useRef(level);
  amount.current = level;
  const reduced = useReducedMotion();
  useEffect(() => {
    const el = canvas.current;
    if (!el || reduced) return undefined;
    const ctx = el.getContext('2d');
    if (!ctx) return undefined;
    const glow = cssVar('--color-v2-globe-glow', 'orange');
    const light = cssVar('--color-v2-globe-light', 'white');
    type Ember = { x: number; y: number; vx: number; vy: number; life: number; size: number };
    const embers: Ember[] = [];
    let raf = 0;
    const fit = () => {
      const r = el.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      el.width = Math.max(1, r.width * dpr);
      el.height = Math.max(1, r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    window.addEventListener('resize', fit);
    const step = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const n = amount.current;
      const born = n * 4;
      for (let i = 0; i < born; i += 1) {
        if (Math.random() > n) continue;
        const x = toward === 'centre' ? w / 2 + (Math.random() - 0.5) * w * 0.5 : Math.random() * w;
        embers.push({ x, y: h + 4, vx: (Math.random() - 0.5) * 0.3, vy: -(0.6 + Math.random() * 1.6) * (0.6 + n), life: 1, size: 0.6 + Math.random() * 1.8 });
      }
      ctx.clearRect(0, 0, w, h);
      for (let i = embers.length - 1; i >= 0; i -= 1) {
        const e = embers[i];
        if (toward === 'centre') e.vx += ((w / 2 - e.x) / w) * 0.08;
        e.x += e.vx;
        e.y += e.vy;
        e.life -= 0.006 + Math.random() * 0.004;
        if (e.life <= 0 || e.y < -4) { embers.splice(i, 1); continue; }
        ctx.globalAlpha = Math.max(0, e.life) * 0.9;
        ctx.fillStyle = e.size > 1.8 ? light : glow;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', fit); };
  }, [reduced, toward]);
  return <canvas ref={canvas} className="v2-found-embers" aria-hidden="true" />;
};

/** A few words others left, rising slowly like embers: the first line of each, never a name. */
const Rising: React.FC<{ posts: WallThread[] }> = ({ posts }) => {
  const lines = posts.slice(0, 6).map((p) => {
    const first = p.body.split('\n')[0].trim();
    return first.length > 72 ? `${first.slice(0, 70).trimEnd()}…` : first;
  });
  return (
    <ul className="v2-found-rising" aria-label="Words others have left in it">
      {lines.map((line, i) => (
        <li key={`${i}-${line}`} style={{ '--i': i, '--x': `${8 + ((i * 37) % 60)}%` } as React.CSSProperties}>{line}</li>
      ))}
    </ul>
  );
};

/** Press and hold: the light grows while held, falls back if let go early. */
function useHold(onDone: () => void) {
  const [progress, setProgress] = useState(0);
  const held = useRef(false);
  const value = useRef(0);
  const finished = useRef(false);
  const raf = useRef(0);
  const last = useRef(0);
  const tick = useCallback((t: number) => {
    const dt = last.current ? t - last.current : 16;
    last.current = t;
    value.current = Math.max(0, Math.min(1, value.current + (held.current ? dt / HOLD_MS : -dt / 600)));
    setProgress(value.current);
    if (value.current >= 1 && !finished.current) {
      finished.current = true;
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.([30, 60, 90]);
      onDone();
      return;
    }
    if (held.current || value.current > 0) raf.current = requestAnimationFrame(tick);
    else last.current = 0;
  }, [onDone]);
  const start = useCallback(() => {
    if (finished.current) return;
    held.current = true;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(15);
    cancelAnimationFrame(raf.current);
    last.current = 0;
    raf.current = requestAnimationFrame(tick);
  }, [tick]);
  const stop = useCallback(() => { held.current = false; }, []);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return { progress, start, stop, done: finished.current };
}

const FireFound: React.FC<{
  art: Artwork;
  posts: WallThread[];
  /** whether the fire takes new words now */
  open: boolean;
  signedIn: boolean;
  /** places their words; null when it worked, else what to say */
  onPlace: (body: string) => Promise<string | null>;
  onSignIn: () => void;
  /** the draft is kept here across a sign in */
  draftKey: string;
  /** where it stands, for a piece Adrian placed in public */
  where?: string | null;
}> = ({ art, posts, open, signedIn, onPlace, onSignIn, draftKey, where = null }) => {
  const [step, setStep] = useState(0);
  const [fed, setFed] = useState(false);
  const [body, setBody] = useState(() => (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(draftKey) ?? '' : ''));
  const [said, setSaid] = useState<string | null>(null);
  const [placed, setPlaced] = useState(false);
  const [busy, setBusy] = useState(false);
  const hold = useHold(useCallback(() => setFed(true), []));
  const title = displayTitle(art);

  useEffect(() => {
    if (typeof sessionStorage === 'undefined') return;
    if (body) sessionStorage.setItem(draftKey, body);
    else sessionStorage.removeItem(draftKey);
  }, [body, draftKey]);

  const next = () => setStep((s) => Math.min(STEPS - 1, s + 1));
  // Tapping the screen goes on, through the story screens only.
  const tapOn = step < 3 ? next : undefined;

  const place = async () => {
    if (!body.trim() || busy) return;
    if (!signedIn) { onSignIn(); return; }
    setBusy(true);
    const failed = await onPlace(body);
    setBusy(false);
    if (failed) { setSaid(failed); return; }
    setBody('');
    setPlaced(true);
    setSaid(FOUND.placed);
  };

  const share = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (navigator.share) await navigator.share({ title, url });
      else { await navigator.clipboard.writeText(url); setSaid('The address is copied.'); }
    } catch { /* they closed the sheet */ }
  };

  return (
    <section className="v2-found" data-found-step={step} aria-label={title} data-wall-found>
      <div className="v2-found-bars" aria-hidden="true">
        {Array.from({ length: STEPS }, (_, i) => <span key={i} data-on={i <= step ? '1' : '0'} />)}
      </div>
      <a href="#leave" className="v2-found-skip" data-found-skip>{FOUND.skip}</a>

      <div className="v2-found-stage" onClick={tapOn} role={tapOn ? 'button' : undefined} tabIndex={tapOn ? 0 : undefined}
        onKeyDown={tapOn ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapOn(); } } : undefined}
        aria-label={tapOn ? FOUND.tap : undefined}>

        {step === 0 && (
          <div className="v2-found-scene" data-found="light">
            <div className="v2-found-light"><GlowDot size={260} warmth={0.85} breathing /></div>
            <p className="v2-found-line">{FOUND.found}</p>
            <div className="v2-found-thumb">
              {art.coverImage && <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="tile" className="h-full w-auto object-contain" />}
            </div>
            <p className="v2-found-name">{title}</p>
            {where && <p className="v2-found-under" data-wall-venue>{where}</p>}
          </div>
        )}

        {step === 1 && (
          <div className="v2-found-scene" data-found="grid">
            <div className="v2-found-globe"><GlobeCanvas mode="behind" work={{ id: art.id, title }} decorative /></div>
            <p className="v2-found-line">{FOUND.grid}</p>
            <p className="v2-found-under">{FOUND.gridUnder}</p>
          </div>
        )}

        {step === 2 && (
          <div className="v2-found-scene" data-found="fed">
            <Embers level={0.35} />
            {posts.length > 0 && <Rising posts={posts} />}
            <p className="v2-found-line">{posts.length ? FOUND.fed : FOUND.unfed}</p>
          </div>
        )}

        {step === 3 && (
          <div className="v2-found-scene" data-found="you">
            <Embers level={fed ? 0.6 : hold.progress} toward="centre" />
            <p className="v2-found-line">{fed ? FOUND.held : FOUND.you}</p>
            {!fed && (
              <button
                type="button"
                className="v2-found-hold"
                style={{ '--p': hold.progress } as React.CSSProperties}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); hold.start(); }}
                onPointerUp={hold.stop}
                onPointerCancel={hold.stop}
                onPointerLeave={hold.stop}
                onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); hold.start(); } }}
                onKeyUp={hold.stop}
                onContextMenu={(e) => e.preventDefault()}
                data-found-hold
              >
                <span className="v2-found-hold-light"><GlowDot size={200} warmth={0.25 + hold.progress * 0.75} /></span>
                <span className="v2-found-hold-word">{FOUND.hold}</span>
              </button>
            )}
            {fed && (
              <div className="v2-found-words" data-found-words>
                <div className="v2-found-light v2-found-bloom"><GlowDot size={220} warmth={1} breathing /></div>
                {open && !placed && (
                  <>
                    <label className="sr-only" htmlFor="found-words">{FOUND.words}</label>
                    <textarea id="found-words" value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} rows={3}
                      placeholder={FOUND.wordsHint} className="v2-found-field" />
                    <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
                      <button type="button" className="v2-found-place" disabled={!body.trim() || busy} onClick={place} data-found-place>
                        {signedIn ? FOUND.place : FOUND.placeSignIn}
                      </button>
                      <button type="button" className="v2-found-quiet" onClick={next}>{FOUND.notNow}</button>
                    </div>
                  </>
                )}
                {said && <p className="v2-found-said" role="status">{said}</p>}
                {(placed || !open) && <button type="button" className="v2-found-quiet" onClick={next}>{FOUND.deeper}</button>}
              </div>
            )}
          </div>
        )}

        {step === 4 && (
          <div className="v2-found-scene" data-found="deeper">
            <Embers level={0.15} />
            <p className="v2-found-line">{FOUND.deeper}</p>
            <nav className="v2-found-ways" aria-label={FOUND.deeper} data-wall-ways>
              <Link to={piecePath(art)} className="v2-wall-way" data-wall-way="piece"><span className="v2-wall-way-name">{FOUND.piece}</span><span className="v2-wall-way-line">{FOUND.pieceLine}</span></Link>
              <Link to={atlasLightPath(art.id)} className="v2-wall-way" data-wall-way="grid"><span className="v2-wall-way-name">{FOUND.theGrid}</span><span className="v2-wall-way-line">{FOUND.theGridLine}</span></Link>
              <Link to="/creations" className="v2-wall-way" data-wall-way="own"><span className="v2-wall-way-name">{FOUND.own}</span><span className="v2-wall-way-line">{FOUND.ownLine}</span></Link>
              <a href={ADRIAN_INSTAGRAM} target="_blank" rel="noopener noreferrer" className="v2-wall-way" data-wall-way="follow"><span className="v2-wall-way-name">{FOUND.follow}</span><span className="v2-wall-way-line">{FOUND.followLine}</span></a>
            </nav>
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
              <button type="button" className="v2-found-quiet" onClick={share} data-found-share>{FOUND.share}</button>
              <a href="#leave" className="v2-found-quiet">{FOUND.read}</a>
            </div>
            {said && <p className="v2-found-said" role="status">{said}</p>}
          </div>
        )}

        {tapOn && <p className="v2-found-tap" aria-hidden="true">{FOUND.tap}</p>}
      </div>
    </section>
  );
};

export default FireFound;
