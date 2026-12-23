import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import type { Artwork } from '../../../types';
import { cutoutFor } from '../../../data/v2/cutouts';
import { img } from '../../../utils/media';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { useReducedMotion } from '../foundation/useReducedMotion';
import { altFor, displayTitle } from '../workDisplay';
import { GUEST_ENTRIES, type GuestEntry } from './cardLookWords';

/*
 * Ten looks for a piece's guest book, for Adrian to pick from (12:15 UTC 23
 * December 2026: "Give me ten different options a hundred times better of what
 * the cards should look like... note cards though that you could read more on...
 * It's like a guest book almost of the art piece and feeling the movement of
 * it"). Preview only, at /wall/<work>?cards=ten. The one he picks moves into
 * FireFound and WallPage, and this file, its words and the .gb rules in
 * master.css go.
 *
 * All ten share the same parts: the words, who left them, "Read on" when there
 * is more, and the ways to reach them that they chose to leave.
 */

const E = GUEST_ENTRIES;

const Ways: React.FC<{ entry: GuestEntry }> = ({ entry }) => {
  const ways = [entry.instagram, entry.website, entry.email ? `Write to ${entry.name}` : undefined].filter(Boolean) as string[];
  if (!ways.length) return null;
  // sample people: the ways show how they look and lead nowhere
  return <span className="gb-ways">{ways.map((w) => <button key={w} type="button" className="gb-way">{w}</button>)}</span>;
};

/** the piece's photograph at full size, and its small local cut-out if that cannot load */
const Photo: React.FC<{ src: string; full: string; part?: number }> = ({ src, full, part }) => {
  const [failed, setFailed] = useState(false);
  return <img src={failed || !full ? src : full} alt="" data-part={part} onError={() => setFailed(true)} />;
};

type CardProps = { entry: GuestEntry; onRead: (entry: GuestEntry) => void; ways?: boolean; children?: React.ReactNode };

/** The parts every look shares. */
const Card: React.FC<CardProps> = ({ entry, onRead, ways = true, children }) => {
  const text = useRef<HTMLParagraphElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = text.current;
    if (!el) return undefined;
    const measure = () => setMore(el.scrollHeight > el.clientHeight + 2);
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [entry]);
  return (
  <article className="gb-card">
    {children}
    <div className="gb-inner">
      <p ref={text} className="gb-words">{entry.words}</p>
      {more && <button type="button" className="gb-more" onClick={() => onRead(entry)}>Read on</button>}
      <footer className="gb-foot">
        <span className="gb-name">{entry.name}</span>
        <span className="gb-when">{entry.when}</span>
        {ways && <Ways entry={entry} />}
      </footer>
    </div>
  </article>
  );
};

type LookProps = { src: string; full: string; alt: string; live: boolean; onRead: (entry: GuestEntry) => void };

/** 1. A real book: two pages lie open, and the leaf turns. */
const Book: React.FC<LookProps> = ({ live, onRead }) => {
  const [at, setAt] = useState(0);
  const [turning, setTurning] = useState(false);
  const [touched, setTouched] = useState(false);
  const still = useReducedMotion();
  const page = (n: number) => E[n % E.length];
  const turn = () => {
    if (turning) return;
    if (still) { setAt((n) => (n + 2) % E.length); return; }
    setTurning(true);
    window.setTimeout(() => { setAt((n) => (n + 2) % E.length); setTurning(false); }, 1500);
  };
  const go = useRef(turn);
  go.current = turn;
  useEffect(() => {
    if (!live || touched || still) return undefined;
    const t = window.setInterval(() => go.current(), 8000);
    return () => window.clearInterval(t);
  }, [live, touched, still]);
  return (
    <div className="gb-book-wrap" onPointerEnter={() => setTouched(true)}>
      <div className="gb-book" data-turning={turning ? '1' : '0'}>
        <div className="gb-page gb-page-left"><Card entry={page(at)} onRead={onRead} /></div>
        <div className="gb-page gb-page-right"><Card entry={page(turning ? at + 3 : at + 1)} onRead={onRead} /></div>
        {turning && (
          <div className="gb-leaf" aria-hidden>
            <div className="gb-page gb-page-right gb-leaf-front"><Card entry={page(at + 1)} onRead={onRead} /></div>
            <div className="gb-page gb-page-left gb-leaf-back"><Card entry={page(at + 2)} onRead={onRead} /></div>
          </div>
        )}
      </div>
      <button type="button" className="gb-turn" onClick={() => { setTouched(true); turn(); }}>Turn the page</button>
    </div>
  );
};

const Row: React.FC<{ entries: readonly GuestEntry[]; onRead: LookProps['onRead']; inside?: (i: number) => React.ReactNode }> = ({ entries, onRead, inside }) => (
  <div className="gb-row">
    {entries.map((e, i) => (
      <div className="gb-slot" key={e.id} style={{ '--i': i } as React.CSSProperties}><Card entry={e} onRead={onRead}>{inside?.(i)}</Card></div>
    ))}
  </div>
);

/** 2. Paper with a lamp behind it; the light passes from one card to the next. */
const Lantern: React.FC<LookProps> = ({ onRead }) => <Row entries={E.slice(0, 3)} onRead={onRead} />;

/** 3. Each card opens onto a different part of the piece, moving slowly behind its window. */
const Window: React.FC<LookProps> = ({ src, full, onRead }) => (
  <Row entries={[E[3], E[1], E[4]]} onRead={onRead} inside={(i) => <span className="gb-window" aria-hidden><Photo src={src} full={full} part={i} /></span>} />
);

/** 4. The piece fills the room and drifts; the cards are dark glass over it. */
const Glass: React.FC<LookProps> = ({ src, full, onRead }) => (
  <>
    <span className="gb-drift" aria-hidden><Photo src={src} full={full} /></span>
    <Row entries={E.slice(0, 3)} onRead={onRead} />
  </>
);

/** 5. Cut in layers like the piece itself: the sheets shift against each other as you move. */
const Layers: React.FC<LookProps> = ({ onRead }) => {
  const box = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  return (
    <div ref={box} className="gb-layers" onPointerMove={(e) => {
      const r = box.current?.getBoundingClientRect();
      if (!r || still) return;
      box.current?.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
      box.current?.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
    }}>
      <Row entries={[E[1], E[0], E[5]]} onRead={onRead} inside={(i) => <span className="gb-cut" data-part={i} aria-hidden>{[0, 1, 2, 3, 4].map((n) => <span key={n} className="gb-sheet" style={{ '--n': n } as React.CSSProperties}><span data-sheet={n} /></span>)}</span>} />
    </div>
  );
};

/** 6. Thick cotton paper laid on a table, the piece pressed into it without ink. */
const Cotton: React.FC<LookProps> = ({ src, onRead }) => (
  <Row entries={E.slice(0, 4)} onRead={onRead} inside={(i) => <><span className="gb-cotton" aria-hidden /><span className="gb-pressed" aria-hidden data-part={i}><img src={src} alt="" /></span></>} />
);

/** 7. A letter folded once: the outside says who and how it begins, and it opens in your hands. */
const Folded: React.FC<LookProps> = ({ live }) => {
  const [open, setOpen] = useState<string | null>(null);
  const shown = useRef(false);
  useEffect(() => {
    if (!live || shown.current) return undefined;
    shown.current = true;
    const t = window.setTimeout(() => setOpen(E[3].id), 900);
    return () => window.clearTimeout(t);
  }, [live]);
  return (
    <div className="gb-row">
      {[E[0], E[3], E[5]].map((e) => {
        const isOpen = open === e.id;
        return (
          <div className="gb-slot" key={e.id}>
            <div className="gb-letter" data-open={isOpen ? '1' : '0'}>
              <div className="gb-letter-top" aria-hidden={!isOpen}><p className="gb-words">{e.words}</p></div>
              <div className="gb-flap">
                <button type="button" className="gb-flap-front" onClick={() => setOpen(e.id)} tabIndex={isOpen ? -1 : 0} aria-hidden={isOpen} aria-label={`Open the letter from ${e.name}`}>
                  <span className="gb-name">{e.name}</span>
                  <span className="gb-first">{e.words.split('\n')[0]}</span>
                  <span className="gb-more">Open it</span>
                </button>
                <div className="gb-flap-back" aria-hidden={!isOpen}>
                  <footer className="gb-foot"><span className="gb-name">{e.name}</span><span className="gb-when">{e.when}</span>{isOpen && <Ways entry={e} />}</footer>
                  {isOpen && <button type="button" className="gb-more" onClick={() => setOpen(null)}>Fold it again</button>}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/** 8. The book as a slow river: three rows drift past each other and wait when you reach for one. */
const River: React.FC<LookProps> = ({ onRead }) => (
  <div className="gb-river">
    {[E, [E[4], E[2], E[5], E[0], E[3], E[1]], [...E].reverse()].map((list, row) => (
      <div className="gb-stream" key={row} data-row={row}>
        {[0, 1].map((copy) => (
          <div className="gb-run" key={copy} aria-hidden={copy === 1} {...(copy === 1 ? { inert: '' as unknown as boolean } : {})}>
            {list.map((e) => <Card key={e.id} entry={e} onRead={onRead} ways={false} />)}
          </div>
        ))}
      </div>
    ))}
  </div>
);

/** 9. The piece at the centre, and everyone who stood before it moving slowly around it. */
const Around: React.FC<LookProps> = ({ src, alt, live, onRead }) => {
  const ring = useRef<HTMLDivElement>(null);
  const hold = useRef(false);
  const still = useReducedMotion();
  useEffect(() => {
    const el = ring.current;
    if (!el) return undefined;
    const cards = Array.from(el.querySelectorAll<HTMLElement>('.gb-orbit'));
    let angle = 0; let last = 0; let frame = 0; let speed = 1;
    const place = () => {
      const w = el.clientWidth;
      const rx = w < 640 ? w * 0.2 : Math.min(w * 0.36, 470); const ry = w < 640 ? 170 : 60;
      cards.forEach((c, i) => {
        const a = angle + (i / cards.length) * Math.PI * 2;
        const near = (Math.cos(a) + 1) / 2; // 1 in front, 0 behind the piece
        c.style.transform = `translate(-50%, -50%) translate(${Math.sin(a) * rx}px, ${Math.cos(a) * ry}px) scale(${0.62 + near * 0.38})`;
        // on a phone there is room for one card at a time, so each passes in front and hands over to the next
        c.style.opacity = String(Math.max(0, Math.min(1, w < 640 ? (near - 0.86) * 9 : (near - 0.18) * 1.9)));
        c.style.zIndex = String(near > 0.42 ? 10 + Math.round(near * 10) : 1);
        c.style.pointerEvents = near > 0.6 ? 'auto' : 'none';
      });
    };
    const tick = (t: number) => {
      const dt = last ? Math.min(t - last, 60) : 0; last = t;
      speed += ((hold.current ? 0 : 1) - speed) * 0.06;
      angle += dt * 0.00016 * speed;
      place();
      frame = requestAnimationFrame(tick);
    };
    place();
    if (live && !still) frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, still]);
  return (
    <div ref={ring} className="gb-around" onPointerEnter={() => { hold.current = true; }} onPointerLeave={() => { hold.current = false; }} onFocus={() => { hold.current = true; }} onBlur={() => { hold.current = false; }}>
      <img className="gb-centre" src={src} alt={alt} />
      {E.slice(0, 5).map((e) => <div className="gb-orbit" key={e.id}><Card entry={e} onRead={onRead} /></div>)}
    </div>
  );
};

/** 10. A gallery wall in daylight: small white labels hung beside the piece, the window's light passing over. */
const Labels: React.FC<LookProps> = ({ src, alt, onRead }) => (
  <div className="gb-wall">
    <span className="gb-daylight" aria-hidden />
    <img className="gb-hung" src={src} alt={alt} />
    <div className="gb-labels">{E.slice(0, 4).map((e) => <Card key={e.id} entry={e} onRead={onRead} />)}</div>
  </div>
);

const LOOKS: { key: string; name: string; line: string; Look: React.FC<LookProps> }[] = [
  { key: 'book', name: 'The open book', line: 'A real guest book. Two people face each other on every spread, and the page turns.', Look: Book },
  { key: 'lantern', name: 'Lit from behind', line: 'Paper with a lamp behind it. The light passes slowly from one person to the next.', Look: Lantern },
  { key: 'window', name: 'A window onto the piece', line: 'Every card holds its own part of the piece, moving slowly behind the words.', Look: Window },
  { key: 'glass', name: 'Dark glass', line: 'The piece fills the room and drifts. The words rest on glass in front of it.', Look: Glass },
  { key: 'layers', name: 'Cut in layers', line: 'Curves of real maple, cut and stacked like your pieces. The layers slide as you move.', Look: Layers },
  { key: 'cotton', name: 'Pressed paper', line: 'Thick cotton notes laid on a table, with the piece pressed into them without ink.', Look: Cotton },
  { key: 'folded', name: 'The folded letter', line: 'You see who it is from and how it begins. Then it opens in your hands.', Look: Folded },
  { key: 'river', name: 'The river', line: 'Everyone’s words drift past at their own pace, and wait when you reach for one.', Look: River },
  { key: 'around', name: 'Around the piece', line: 'The piece stays at the center, and everyone who stood before it moves around it.', Look: Around },
  { key: 'labels', name: 'Gallery labels', line: 'White labels beside the piece on a daylit wall, with window light passing over them.', Look: Labels },
];

const Section: React.FC<{ n: number; look: (typeof LOOKS)[number]; src: string; full: string; alt: string }> = ({ n, look, src, full, alt }) => {
  const box = useRef<HTMLElement>(null);
  const reader = useRef<HTMLDialogElement>(null);
  const [live, setLive] = useState(false);
  const [entry, setEntry] = useState<GuestEntry | null>(null);
  useEffect(() => {
    if (!box.current) return undefined;
    const watch = new IntersectionObserver(([e]) => setLive(e.isIntersecting), { threshold: 0.25 });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  const read = (e: GuestEntry) => { setEntry(e); reader.current?.showModal(); };
  return (
    <section ref={box} id={`card-${n}`} className="gb" data-look={look.key} data-live={live ? '1' : '0'} aria-labelledby={`card-${n}-name`}>
      <header className="gb-head">
        <h2 id={`card-${n}-name`} className="gb-title">{n}. {look.name}</h2>
        <p className="gb-line">{look.line}</p>
      </header>
      <div className="gb-stage"><look.Look src={src} full={full} alt={alt} live={live} onRead={read} /></div>
      <dialog ref={reader} className="gb-reader" aria-label={entry ? `Words from ${entry.name}` : undefined} onClick={(e) => { if (e.target === reader.current) reader.current.close(); }}>
        {entry && (
          <div className="gb-reader-sheet">
            <p className="gb-words">{entry.words}</p>
            <footer className="gb-foot"><span className="gb-name">{entry.name}</span><span className="gb-when">{entry.when}</span><Ways entry={entry} /></footer>
            <button type="button" className="gb-more" onClick={() => reader.current?.close()}>Close</button>
          </div>
        )}
      </dialog>
    </section>
  );
};

const CardLooks: React.FC<{ art: Artwork }> = ({ art }) => {
  const src = cutoutFor(art) ?? '';
  useMetaTags({ title: `${displayTitle(art)}: ten guest book cards` });
  return (
    <div className="gb-page-all" data-v2="card-looks">
      <header className="gb-intro">
        <h1 className="v2-heading">Ten cards for the guest book</h1>
        <p className="gb-line">Sample words and people. The names and links lead nowhere yet.</p>
        <Link to={`/wall/${art.id}?as=guest`} className="v2-link font-body text-sm">Back to its fire</Link>
      </header>
      <nav className="gb-nav" aria-label="The ten cards">
        {LOOKS.map((l, i) => <a key={l.key} href={`#card-${i + 1}`} aria-label={`${i + 1}. ${l.name}`}>{i + 1}</a>)}
      </nav>
      {/* the soft, torn edge of cotton paper */}
      <svg width="0" height="0" aria-hidden style={{ position: 'absolute' }}><filter id="gb-deckle"><feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="3" seed="7" /><feDisplacementMap in="SourceGraphic" scale="3.5" /></filter></svg>
      {LOOKS.map((l, i) => <Section key={l.key} n={i + 1} look={l} src={src} full={art.coverImage ? img(art.coverImage, { w: 2000 }) : ''} alt={altFor(art)} />)}
    </div>
  );
};

export default CardLooks;
