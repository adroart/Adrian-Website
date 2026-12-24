import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { cutoutFor } from '../../../data/v2/cutouts';
import { PUBLIC_VENUES } from '../../../data/v2/globe/venues';
import type { Artwork } from '../../../types';
import { piecePath } from '../../../utils/pieceSlug';
import { isPreview } from '../foundation/isPreview';
import { useReducedMotion } from '../foundation/useReducedMotion';
import SoftGlow from '../wall/SoftGlow';
import { altFor, displayTitle, OPENING_WORK_ID } from '../workDisplay';

/*
 * How a piece is fed, shown and not done here (canon/rulings.md G69). Adrian,
 * 23 December 2026: "We've now developed new ways to feed your piece by scanning
 * the QR code and here should just be the steps kind of around it and what you
 * do with vectors and graphics and other little parts that get you into the
 * actual process of feeding it, not trying to feed it from here."
 *
 * The piece stands in the middle and its light grows as the four steps around
 * it play, each a small moving drawing. The steps are those of the scanning
 * screens (components/v2/wall/FireFound.tsx); feeding happens there, beside a
 * real piece. Under it are the two ways in: a piece standing in public now, and
 * the garden, for someone who already holds one.
 */

/** Drafted, waiting for Adrian's yes. */
const HOW = {
  title: 'Feed your piece',
  lead: 'A piece is fed by the people standing in front of it.',
  steps: [
    { key: 'find', title: 'Stand with it', line: 'In a home, at a show, or in a shop.' },
    { key: 'open', title: 'Open the gateway beside it', line: 'Point your phone at the round mark, and its fire opens.' },
    { key: 'hold', title: 'Give it your words', line: 'Write a few, then hold until they are in it.' },
    { key: 'grow', title: 'See its light grow', line: 'Your words stay with the piece, and its light on the globe burns warmer.' },
  ],
  now: 'Standing in public now',
  open: 'See what the gateway opens',
  yours: 'You already hold one',
  yoursLine: 'Its garden is where you tend it: your dream, its questions, and what you let shine.',
  garden: 'Walk the garden',
  gardenLive: "Your piece's own page opens its garden.",
} as const;

const STEP_MS = 4600;

const at = (cx: number, cy: number, r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.sin(a), cy - r * Math.cos(a)] as const;
};

/** The gateway, drawn after the engraved dandelion (D18). A likeness only: it opens nothing if scanned. */
const Gateway: React.FC<{ x: number; y: number; r: number }> = ({ x, y, r }) => (
  <g className="v2-how-gateway">
    {Array.from({ length: 36 }, (_, i) => {
      const long = i % 3 === 0;
      const [x1, y1] = at(x, y, r * 0.7, i * 10);
      const [x2, y2] = at(x, y, r * (long ? 1 : 0.86), i * 10);
      return (
        <g key={i}>
          <line x1={x1} y1={y1} x2={x2} y2={y2} />
          <circle className="v2-how-dot" cx={x2} cy={y2} r={r * (long ? 0.042 : 0.03)} />
        </g>
      );
    })}
    {[0, 90, 270].map((deg) => {
      const [cx, cy] = at(x, y, r * 0.46, deg);
      return <g key={deg}><circle cx={cx} cy={cy} r={r * 0.13} /><circle className="v2-how-dot" cx={cx} cy={cy} r={r * 0.055} /></g>;
    })}
    {Array.from({ length: 24 }, (_, i) => {
      const [cx, cy] = at(x, y, r * (0.08 + 0.5 * Math.sqrt((i * 0.61803) % 1)), 110 + ((i * 137.5) % 140));
      return <circle key={i} className="v2-how-dot" cx={cx} cy={cy} r={r * (i % 4 ? 0.02 : 0.036)} />;
    })}
  </g>
);

/** Someone in front of a piece on a wall, with the small mark beside it. */
const Find: React.FC<{ cut: string | null }> = ({ cut }) => (
  <>
    <path d="M10 116 H190 M10 116 L0 134 M190 116 L200 134" />
    <circle className="v2-how-light" cx="92" cy="54" r="50" fill="url(#how-warm)" />
    {cut && <image href={cut} x="54" y="16" width="76" height="76" preserveAspectRatio="xMidYMid meet" />}
    <Gateway x={150} y={60} r={9} />
    <g className="v2-how-walker">
      <circle cx="0" cy="68" r="6.5" />
      <path d="M-10 124 C-11 100 -11 80 0 79 C11 80 11 100 10 124" />
    </g>
  </>
);

const Phone: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <>
    <rect className="v2-how-ground" x="-27" y="-50" width="54" height="100" rx="8" />
    <path d="M-6 -44 H6" />
    {children}
  </>
);

/** A phone comes to the mark, and the mark lights. */
const Open: React.FC = () => (
  <>
    <circle className="v2-how-light" cx="78" cy="70" r="66" fill="url(#how-warm)" />
    <Gateway x={78} y={70} r={48} />
    <g className="v2-how-phone">
      <Phone>
        <circle className="v2-how-light" cx="0" cy="0" r="24" fill="url(#how-warm)" />
        <path className="v2-how-corner" d="M-17 -10 V-17 H-10 M10 -17 H17 V-10 M17 10 V17 H10 M-10 17 H-17 V10" />
      </Phone>
    </g>
  </>
);

/** Words write themselves, the ring fills under a held thumb, and they rise as light. */
const Hold: React.FC = () => (
  <g transform="translate(100 70) scale(1.24)">
    <Phone>
      <path className="v2-how-words" pathLength={1} d="M-17 -30 c3 -4 5 4 8 0 s5 4 8 0 s5 4 8 0 s5 3 8 0" />
      <path className="v2-how-words" pathLength={1} d="M-17 -20 c3 -4 5 4 8 0 s5 4 8 0 s5 4 8 0" />
      <path className="v2-how-words" pathLength={1} d="M-17 -10 c3 -4 5 4 8 0 s5 3 8 0" />
      <circle className="v2-how-light" cx="0" cy="22" r="24" fill="url(#how-warm)" />
      <circle className="v2-how-faint" cx="0" cy="22" r="14" />
      <circle className="v2-how-ring" pathLength={1} cx="0" cy="22" r="14" transform="rotate(-90 0 22)" />
    </Phone>
    <path className="v2-how-thumb v2-how-ground" d="M-7 62 C-9 46 -8 20 0 17 C8 20 9 46 8 62" />
    {[-12, -4, 5, 13].map((x, i) => (
      <circle key={x} className="v2-how-spark" cx={x} cy="-6" r="1.4" style={{ '--i': i } as React.CSSProperties} />
    ))}
  </g>
);

/** The globe, its lights, and one that grows. */
const Grow: React.FC = () => (
  <>
    <circle cx="100" cy="70" r="58" />
    <g className="v2-how-faint">
      <ellipse cx="100" cy="70" rx="22" ry="58" />
      <ellipse cx="100" cy="70" rx="44" ry="58" />
      <path d="M44 54 Q100 70 156 54 M44 88 Q100 104 156 88 M100 12 V128" />
    </g>
    {[[72, 40, 9], [130, 48, 7], [84, 98, 8], [136, 92, 10], [60, 74, 6]].map(([cx, cy, r]) => (
      <circle key={`${cx}`} cx={cx} cy={cy} r={r} fill="url(#how-warm)" stroke="none" />
    ))}
    <circle className="v2-how-growing" cx="108" cy="66" r="40" fill="url(#how-warm)" />
    <circle className="v2-how-heart" cx="108" cy="66" r="1.8" />
  </>
);

const FeedYourPiece: React.FC<{ /** the piece someone is with, who stands in the middle */ piece?: Artwork }> = ({ piece }) => {
  const preview = isPreview();
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [live, setLive] = useState(false);
  const [held, setHeld] = useState(false);

  // It plays only while someone can see it.
  useEffect(() => {
    if (!box.current || typeof IntersectionObserver === 'undefined') return undefined;
    const watch = new IntersectionObserver(([entry]) => setLive(entry.isIntersecting), { threshold: 0.15 });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (reduced || !live || held) return undefined;
    const t = window.setTimeout(() => setStep((s) => (s + 1) % HOW.steps.length), STEP_MS);
    return () => window.clearTimeout(t);
  }, [reduced, live, held, step]);

  // The real garden page (G50), on the piece you said is yours, else the opening piece.
  const yours = typeof window !== 'undefined' ? window.localStorage.getItem('ar-yours') : null;
  const garden = FULL_ARCHIVE.find((a) => a.id === (yours ?? OPENING_WORK_ID ?? 'UL-102')) ?? FULL_ARCHIVE[0];
  // The piece in the middle is one a visitor can really go and stand with.
  const venue = PUBLIC_VENUES[0];
  const art = FULL_ARCHIVE.find((a) => a.id === venue?.workId) ?? garden;
  const shown = piece && cutoutFor(piece) ? piece : art;
  const cut = cutoutFor(shown);
  const DRAWINGS = [<Find key="find" cut={cut} />, <Open key="open" />, <Hold key="hold" />, <Grow key="grow" />];

  return (
    <section aria-labelledby="feed-heading" className="v2-how" id="feeding" data-v2="feed-your-piece">
      <header className="flex flex-col gap-3">
        <h2 id="feed-heading" className="v2-heading">{HOW.title}</h2>
        <p className="font-body text-lg text-v2-ink">{HOW.lead}</p>
      </header>

      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs>
          <radialGradient id="how-warm">
            <stop offset="0" className="v2-how-stop-a" />
            <stop offset="0.35" className="v2-how-stop-b" />
            <stop offset="1" className="v2-how-stop-c" />
          </radialGradient>
        </defs>
      </svg>

      <div ref={box} className="v2-how-stage" data-live={live && !reduced ? '1' : '0'} onPointerLeave={() => setHeld(false)}>
        <div className="v2-how-piece" data-feed-piece style={{ '--fed': reduced ? 0.8 : [0.12, 0.35, 0.7, 1][step] } as React.CSSProperties}>
          <SoftGlow level={reduced ? 0.8 : 0.2 + step * 0.26} className="v2-how-glow" />
          {cut && <img src={cut} alt={altFor(shown)} />}
        </div>
        <ol className="contents" data-feed-steps>
          {HOW.steps.map((s, i) => (
            <li
              key={s.key}
              className="v2-how-step"
              data-feed-step={s.key}
              data-on={step === i ? '1' : '0'}
              onPointerEnter={(e) => { if (e.pointerType === 'mouse') { setStep(i); setHeld(true); } }}
              onClick={() => setStep(i)}
            >
              <svg viewBox="0 0 200 140" className="v2-how-drawing" aria-hidden="true">{DRAWINGS[i]}</svg>
              <div>
                <h3 className="v2-how-title">{s.title}</h3>
                <p className="font-body text-v2-ink-muted">{s.line}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="v2-how-ways">
        {venue && (
          <div className="flex flex-col items-start gap-2" data-feed-public>
            <h3 className="v2-how-title">{HOW.now}</h3>
            <p className="font-body text-v2-ink-muted">{displayTitle(art)} · {venue.venue}, {venue.city}</p>
            <Link to={`/wall/${encodeURIComponent(venue.workId)}${preview ? '?as=guest' : ''}`} className="v2-caretaker-action mt-2" data-feed-open>{HOW.open}</Link>
          </div>
        )}
        <div className="flex flex-col items-start gap-2" data-feed-keeper>
          <h3 className="v2-how-title">{HOW.yours}</h3>
          <p className="font-body text-v2-ink-muted">{HOW.yoursLine}</p>
          {preview
            ? <Link to={`${piecePath(garden)}/garden`} className="v2-caretaker-action mt-2" data-feed-garden>{HOW.garden}</Link>
            : <p className="font-body text-v2-ink">{HOW.gardenLive}</p>}
        </div>
      </div>
    </section>
  );
};

export default FeedYourPiece;
