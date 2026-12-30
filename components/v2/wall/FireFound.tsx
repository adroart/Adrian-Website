import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import type { Artwork } from '../../../types';
import { piecePath } from '../../../utils/pieceSlug';
import { toAnswer, type WallThread, type WallWriter } from '../../../utils/pieceWall';
import { blessingFor } from '../../../data/v2/blessings';
import { cutoutFor } from '../../../data/v2/cutouts';
import ArtImage from '../../ArtImage';
import GlobeCanvas, { useGlobeLights } from '../foundation/globe/GlobeCanvas';
import PiecePlaces from '../foundation/PiecePlaces';
import { neighboursOf } from '../piece/neighbours';
import { STORIES } from '../../../data/generatedStories';
import { resolveStory } from '../../../data/v2/stories';
import { LASTING_LINE } from '../../../data/v2/lastingLine';
import FormingParticles, { type FormingHandle } from '../opening/FormingParticles';
import SoftGlow from './SoftGlow';
import { wordsCard } from './wordsCard';
import { instagramHandle, websiteAddress } from '../../../utils/fireGuest';
import { ADDED } from '../words/Added';
import { GlassCard, GuestReader, type Reading, type SendLetter } from './GuestBook';
import { imageSrc } from '../../../utils/media';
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
 * 22 December: "This sounds super egotistical" (the line about every piece
 * he makes), and "the lights... look like a ball. They're supposed to look
 * more like a glow... this is the first contact people have to the art." So
 * the words are about the piece and the person holding the phone, never the
 * artist, and every light is SoftGlow, a glow with no edge. The first screen
 * is the art itself gathering out of that glow, grain by grain, in the
 * forming his opening already uses (R21, R26, R27), then the real photograph.
 *
 * Every line here is drafted, not Adrian's yet (FOUND).
 */

/** Who left the words, when they gave no name: the dream board's own word. */
const SOMEONE = 'Someone';

export const FOUND = {
  skip: 'Skip to its fire',
  tap: 'Tap to go on',
  // the same cue where there is a mouse and nothing to tap
  click: 'Click to go on',
  on: 'Go on',
  found: 'You found a light.',
  // The settled pillar (collector-screen-wording.md): "We are drawn to these pieces by resonance... a resonant grid across the planet, people who cherish what these pieces hold."
  grid: 'We are drawn to these pieces by resonance.',
  gridUnder: 'A resonant grid across the planet, people who cherish what these pieces hold.',
  fed: 'Meaning is made by putting love into something.',
  // Adrian, 19 December 2026 (canon/why/grid-story.md).
  fedUnder: 'When we do it together, we feel the love of those around us.',
  unfed: 'Meaning is made by putting love into something.',
  unfedUnder: 'Nobody has placed anything in this one yet. Be the first.',
  hold: 'Hold to give it your light',
  // The locked collector wording (collector-screen-wording.md, "It carries on").
  held: 'Hundreds of years from now, whoever is fortunate enough to caretake this art will feel the love you have infused it with today.',
  // The drawing he approved, 30 December 2026 (G89): answer the person before you, then your own.
  standing: 'You are standing in front of',
  before: 'Someone stood here before you',
  answerTo: (name: string) => (name === SOMEONE ? 'Answer them' : `Answer ${name}`),
  answerSend: 'Send your answer',
  answerThen: 'Then it is your turn.',
  feel: 'What do you feel here?',
  others: 'Others who stood here',
  aFew: 'A few words',
  place: 'Place them',
  placeSignIn: 'Sign in to place them',
  name: 'Your first name, if you like',
  instagram: 'Your Instagram, if you like',
  website: 'Your website, if you like',
  email: 'Your email, if people may write to you',
  seen: 'Your words, your name and your links are shown with this piece, here and on the globe, for everyone who finds it. Your email is never shown.',
  asked: 'We sent you one email. Say yes there, and people can write to you.',
  first: 'The first words this piece has held.',
  shareWords: 'Share your words',
  // Adrian, 00:17 UTC 23 December 2026: the second part is "staying connected not only to the piece
  // and its journey, but also the art project... and other things that I will do in the future".
  // Drafted, not his: what is offered is a proposal until he says yes. It offers only what is
  // really sent: nothing on the site can tell a guest when a piece moves, so it does not say so.
  close: 'Stay close',
  closeLine: 'See new work first. Rarely, and only that.',
  closeEmail: 'Your email',
  closeSend: 'Keep me close',
  closeDone: 'Thank you. Look for one email to confirm.',
  closePrivate: 'Your email stays private. It is never shown with your words.',
  // Drafted: someone who arrived by a shared link, not standing with the piece (G63).
  away: 'Its fire is fed by those who stand with it.',
  awayUnder: 'Find it, and open the gateway beside it.',
  shareMade: 'Your card is saved.',
  notNow: 'Not now',
  placed: 'Your words are in it now, for as long as it exists.',
  // Adrian, 19 December 2026 (canon/why/grid-story.md).
  deeper: 'Our dreams, when we show up for them and we put our love into them, they become stronger.',
  deeperUnder: 'Go deeper',
  own: 'One of your own',
  ownLine: 'Every work, and pieces made for you',
  oneOf: (n: number) => `One of ${n.toLocaleString('en')} lights`,
  kin: 'Its kin',
  // Drafted (00:35 UTC 23 December 2026, his direction, not his words): once they know they want to
  // leave a mark, they choose to write now or read the piece's story first; the way back is always there.
  writeNow: 'Leave your words',
  backToWords: 'Back to my words',
  closed: 'Its fire is resting for now.',
  signNext: 'Leave it with the piece',
  signLine: 'Sign your words, if you like.',
  signUnder: 'So whoever lives with it can find you.',
  toHold: 'Give them to the piece',
  holdUnder: 'Fill them with your love as you hold.',
  // Drafted from Adrian's own words (00:38 and 00:42 UTC 23 December 2026, ruling G65):
  // the practice comes first and needs no piece; the invitation says openly that it is not a sale; for those
  // who feel called, a piece is a visual anchor in the grid and they become a holder of its story. No discount.
  practice: 'Take the practice with you',
  practiceLine: 'Speak what you dream, and put your love into what you live with. You can do this with anything in your life. You do not need a piece for it.',
  invite: 'An invitation, not a sale',
  inviteLine: 'If you feel deeply called to this, you can become part of the resonant grid. A piece of your own becomes a light on the planet that holds your dream and slowly reminds you of it, and its story becomes yours to carry.',
  inviteWay: 'Become part of the grid',
  badWebsite: 'That does not look like a web address. Something like yourname.com.',
  badEmail: 'That does not look like an email address.',
  badInstagram: 'That does not look like an Instagram name. Letters, numbers, dots and underscores.',
  story: 'Its story',
  onward: 'See where it glows',
  made: 'Have one made for you',
  follow: 'Follow Adrian',
  followLine: 'Instagram · @adrianrasmussen',
  share: 'Bring someone here',
  read: 'Read its fire',
};

const ADRIAN_INSTAGRAM = 'https://www.instagram.com/adrianrasmussen';
// About a second (Adrian, 23 December: "the hold doesn't happen quick enough"; it was 2.2 s).
const HOLD_MS = 1000;
// Adrian, 00:33 UTC 23 December 2026: the invitation to interact comes first, and the piece's
// story supports it without pulling people away before they leave their mark. So: the piece
// and one line of it, what others left, their own turn (its story one tap away while they
// write), then where it glows and the ways deeper.
const STEPS = 4;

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
    // Each ember is a tiny glow stamped from one soft sprite, never a hard dot.
    const sprite = (colour: string) => {
      const c = document.createElement('canvas');
      c.width = c.height = 32;
      const g = c.getContext('2d');
      if (!g) return c;
      const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      grad.addColorStop(0, colour);
      grad.addColorStop(0.25, colour);
      grad.addColorStop(1, 'transparent');
      g.globalAlpha = 1;
      g.fillStyle = grad;
      g.fillRect(0, 0, 32, 32);
      return c;
    };
    const glow = sprite(cssVar('--color-v2-globe-glow', 'orange'));
    const light = sprite(cssVar('--color-v2-globe-light', 'white'));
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
      ctx.globalCompositeOperation = 'lighter';
      for (let i = embers.length - 1; i >= 0; i -= 1) {
        const e = embers[i];
        if (toward === 'centre') e.vx += ((w / 2 - e.x) / w) * 0.08;
        e.x += e.vx;
        e.y += e.vy;
        e.life -= 0.006 + Math.random() * 0.004;
        if (e.life <= 0 || e.y < -4) { embers.splice(i, 1); continue; }
        ctx.globalAlpha = Math.max(0, e.life) * 0.8;
        const s = e.size * 5;
        ctx.drawImage(e.size > 1.8 ? light : glow, e.x - s / 2, e.y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', fit); };
  }, [reduced, toward]);
  return <canvas ref={canvas} className="v2-found-embers" aria-hidden="true" />;
};

/** The newest words others left, each card of dark glass rising out of the embers and settling (G67). */
const Rising: React.FC<{ posts: WallThread[]; onRead: (post: WallThread, writing?: boolean) => void }> = ({ posts, onRead }) => (
  // A tap on a card's own buttons is not a tap on the story.
  <ul className="v2-found-cards" aria-label="Words others have left in it" data-count={Math.min(posts.length, 3)}>
    {posts.slice(0, 3).map((p, i) => (
      <li key={p.id} style={{ '--i': i } as React.CSSProperties}
        onClick={(e) => { if ((e.target as HTMLElement).closest('a, button')) e.stopPropagation(); }}
        onKeyDown={(e) => { if ((e.target as HTMLElement).closest('a, button')) e.stopPropagation(); }}>
        <GlassCard words={p.body} writer={p.writer} added={p.added} onRead={() => onRead(p)} onWrite={() => onRead(p, true)} />
      </li>
    ))}
  </ul>
);

/**
 * The first contact: a glow in the dark, and the piece gathering out of it,
 * grain by grain in its own colours, until the photograph takes over. With
 * no cut-out, or with reduced motion, the photograph simply rises out of the glow.
 */
const FirstLight: React.FC<{ art: Artwork; onFormed: () => void }> = ({ art, onFormed }) => {
  const reduced = useReducedMotion();
  const cutout = cutoutFor(art);
  const grains = useRef<FormingHandle>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [formed, setFormed] = useState(reduced || !cutout);
  const [glowLevel, setGlowLevel] = useState(0.2);
  const formedCb = useRef(onFormed);
  formedCb.current = onFormed;

  useEffect(() => {
    if (reduced || !cutout) {
      setGlowLevel(0.7);
      const id = window.setTimeout(() => formedCb.current(), reduced ? 0 : 1600);
      return () => window.clearTimeout(id);
    }
    let raf = 0;
    const began = performance.now();
    const WAIT = 900;
    const GATHER = 4600;
    const tick = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - began - WAIT) / GATHER));
      const eased = 1 - Math.pow(1 - t, 2.2);
      grains.current?.set(eased);
      setGlowLevel(0.2 + 0.55 * eased);
      if (t >= 1) { setFormed(true); formedCb.current(); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduced, cutout]);

  return (
    <div className="v2-found-first" data-found-formed={formed ? '1' : '0'}>
      <SoftGlow level={glowLevel} className="v2-found-first-glow" />
      <div ref={frame} className="v2-found-first-art">
        {cutout
          ? <img src={cutout} alt={altFor(art)} className="v2-found-first-photo" />
          : art.coverImage && <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="product" className="v2-found-first-photo" />}
      </div>
      {cutout && !reduced && (
        <div className="v2-found-first-grains" aria-hidden="true">
          <FormingParticles ref={grains} src={cutout} target={frame} className="w-full h-full" />
        </div>
      )}
    </div>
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
  const reset = useCallback(() => { held.current = false; finished.current = false; value.current = 0; setProgress(0); }, []);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return { progress, start, stop, reset, done: finished.current };
}

/** What a guest shows beside their words (G62), and the field no person sees. */
export type GuestMark = { name: string; instagram: string; website: string; email: string; fax: string };
const NO_MARK: GuestMark = { name: '', instagram: '', website: '', email: '', fax: '' };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** What a guest typed about themselves, shaped as it will show; or what to say when a part of it is not right. */
function readMark(mark: GuestMark): { mark: GuestMark } | { wrong: string } {
  const instagram = instagramHandle(mark.instagram);
  if (instagram === undefined) return { wrong: FOUND.badInstagram };
  const website = websiteAddress(mark.website);
  if (website === undefined) return { wrong: FOUND.badWebsite };
  const email = mark.email.trim();
  if (email && !EMAIL.test(email)) return { wrong: FOUND.badEmail };
  return { mark: { name: mark.name.trim(), instagram: instagram ?? '', website: website ?? '', email, fax: mark.fax } };
}

/** Their own card, as everyone else will see it. */
function asWriter(mark: GuestMark): WallWriter {
  const instagram = instagramHandle(mark.instagram) || null;
  const website = websiteAddress(mark.website) || null;
  return {
    name: mark.name.trim() || SOMEONE,
    tag: instagram,
    links: [
      ...(instagram ? [{ kind: 'instagram' as const, url: `https://www.instagram.com/${instagram}/` }] : []),
      ...(website ? [{ kind: 'website' as const, url: website }] : []),
    ],
  };
}

const FireFound: React.FC<{
  art: Artwork;
  posts: WallThread[];
  /** whether the fire takes new words now */
  open: boolean;
  signedIn: boolean;
  /** places their words; `failed` says what went wrong, `asked` that an email went out for their yes */
  onPlace: (body: string, mark: GuestMark) => Promise<{ failed: string | null; asked?: boolean }>;
  /** passes a letter to someone who left words here */
  onLetter: SendLetter;
  /** answers the person before them, before they leave their own (G89) */
  onAnswer: (post: WallThread, body: string, name: string) => Promise<string | null>;
  onSignIn: () => void;
  /** the draft is kept here across a sign in */
  draftKey: string;
  /** where it stands, for a piece Adrian placed in public */
  where?: string | null;
  /** the screen to open on: their own turn, when they come back to feed it from the fire below */
  startAt?: number;
  /** they scanned the card beside the piece, so they are standing with it and may feed it (G63) */
  here?: boolean;
  /** whether a website and an email can be left too: a guest with no account, on a piece's fire (G67) */
  ways?: boolean;
}> = ({ art, posts, open, signedIn, onPlace, onAnswer, onLetter, onSignIn, draftKey, where = null, startAt = 0, here = true, ways = false }) => {
  const [step, setStep] = useState(startAt);
  const [arrived, setArrived] = useState(false);
  // Their turn, in order: write (its story one tap away), sign, hold, placed.
  const [phase, setPhase] = useState<'story' | 'write' | 'sign' | 'hold' | 'placed'>('write');
  const [answer, setAnswer] = useState('');
  const [chosen, setChosen] = useState<WallThread | null>(null);
  const [body, setBody] = useState(() => (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(draftKey) ?? '' : ''));
  const [said, setSaid] = useState<string | null>(null);
  const [placed, setPlaced] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mark, setMark] = useState<GuestMark>(NO_MARK);
  const [left, setLeft] = useState<{ words: string; name: string | null; writer: WallWriter } | null>(null);
  const [reading, setReading] = useState<Reading>(null);
  const [email, setEmail] = useState('');
  const [close, setClose] = useState<'idle' | 'busy' | 'done' | string>('idle');
  const firstToCome = posts.length === 0;
  // The hold is the giving: when it fills, their words are placed (Adrian, 00:35 UTC 23 December 2026:
  // the hold is the practice of putting love into an object, felt more than explained (G65).
  const placeRef = useRef<() => void>(() => {});
  const hold = useHold(useCallback(() => placeRef.current(), []));
  const title = displayTitle(art);
  // How warm the piece is while they write: grows with their words, full at about three sentences.
  const warmth = Math.min(1, body.trim().length / 220);
  // The scale of the whole: every piece is a light (G6), so the count is every light but the preview's samples.
  const { lights } = useGlobeLights({ id: art.id, title });
  const lightCount = lights.filter((l) => l.kind !== 'placeholder').length;
  // Its kin on the grid, the works either side of it in its family. No claim of availability here: the piece page says that.
  // One line of the piece, its own or its series' words (the same line its page leads with), and
  // its story, a tap away while they write.
  const resolvedStory = React.useMemo(() => resolveStory(art, STORIES), [art]);
  const pieceLine = resolvedStory?.line ?? null;
  const story = React.useMemo(() => (art.longDescription || art.seriesDescription || art.description || '')
    .split(/\n{2,}/).map((t) => t.trim()).filter(Boolean).slice(0, 4), [art]);
  const kin = React.useMemo(() => {
    const n = neighboursOf(art);
    if (!n) return [];
    const seen = new Set<string>([art.id]);
    return [n.prev, n.next].filter((k): k is Artwork => !!k && !seen.has(k.id) && !!seen.add(k.id));
  }, [art]);

  useEffect(() => {
    if (typeof sessionStorage === 'undefined') return;
    if (body) sessionStorage.setItem(draftKey, body);
    else sessionStorage.removeItem(draftKey);
  }, [body, draftKey]);

  const next = () => setStep((s) => Math.min(STEPS - 1, s + 1));
  // Each screen opens at its top, even after a long story or ending was scrolled.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    if (typeof window !== 'undefined' && window.scrollY > 0) window.scrollTo({ top: 0 });
  }, [step, phase]);
  // Tapping the screen goes on, through the story screens only.
  const asking = step === 1 && here && open ? chosen ?? toAnswer(posts) : null;
  const tapOn = step < 2 && !asking ? next : undefined;
  const sendAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!asking || !answer.trim() || busy) return;
    if (!signedIn) { onSignIn(); return; }
    // The words they are answering stay on the screen while the answer goes, whatever else arrives.
    setChosen(asking);
    setBusy(true);
    const failed = await onAnswer(asking, answer, mark.name);
    setBusy(false);
    setSaid(failed);
    if (failed) return;
    setAnswer('');
    setChosen(null);
    next();
  };
  const blessing = blessingFor(art.id);
  const standing = <p className="v2-found-standing">{FOUND.standing}<span className="v2-found-standing-name">{title}</span></p>;

  const place = async () => {
    if (!body.trim() || busy) return;
    if (!signedIn) { onSignIn(); return; }
    const read = readMark(mark);
    if ('wrong' in read) { setSaid(read.wrong); setPhase('sign'); return; }
    setBusy(true);
    const { failed, asked } = await onPlace(body, read.mark);
    setBusy(false);
    if (failed) { setSaid(failed); hold.reset(); setPhase('sign'); return; }
    setLeft({ words: body, name: read.mark.name || null, writer: asWriter(read.mark) });
    setBody('');
    setPlaced(true);
    setPhase('placed');
    setSaid([FOUND.placed, firstToCome && FOUND.first, asked && FOUND.asked].filter(Boolean).join(' '));
  };

  placeRef.current = () => { void place(); };
  // Signing checks their links before the hold, so the hold never fails on it.
  const toHold = () => {
    setSaid(null);
    if (!signedIn) { onSignIn(); return; }
    const read = readMark(mark);
    if ('wrong' in read) { setSaid(read.wrong); return; }
    setPhase('hold');
  };

  // The second, separate ask, only after their words are placed and never a condition:
  // staying close to the piece and the project, through Adrian's own mailing list (Kit, /api/subscribe).
  const keepClose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setClose('That does not look like an email address.'); return; }
    setClose('busy');
    const response = await fetch('/api/subscribe', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim() }),
    }).catch(() => null);
    setClose(response?.ok ? 'done' : 'That did not go through. Try again in a moment.');
  };

  // Their words as a story sized picture, to share where their friends will see it.
  const shareWords = async () => {
    if (!left) return;
    const address = typeof window !== 'undefined' ? window.location.href.split('?')[0] : '';
    const blob = await wordsCard({ art: art.coverImage ? imageSrc(art.coverImage, { w: 1000, format: 'jpg' }) : '', title, words: left.words, name: left.name, address });
    if (!blob) return;
    const file = new File([blob], `${art.id.toLowerCase()}-my-words.jpg`, { type: 'image/jpeg' });
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title }); return; }
    } catch { return; }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    setSaid(FOUND.shareMade);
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
        aria-label={tapOn ? FOUND.on : undefined}>

        {step === 0 && (
          <div className="v2-found-scene v2-found-scene-first" data-found="light" data-found-arrived={arrived ? '1' : '0'}>
            <FirstLight art={art} onFormed={() => setArrived(true)} />
            <p className="v2-found-line v2-found-after">{FOUND.found}</p>
            <p className="v2-found-name v2-found-after">{title}</p>
            {pieceLine && <p className="v2-found-under v2-found-after" data-found-piece-line>{pieceLine}</p>}
            {where && <p className="v2-found-under v2-found-after" data-wall-venue>{where}</p>}
          </div>
        )}

        {asking && (
          <div className="v2-found-scene" data-found="answer">
            <Embers level={0.25} />
            {standing}
            {blessing && <p className="v2-found-blessing" data-found-blessing>{blessing}</p>}
            <form className="v2-found-words v2-found-page" onSubmit={sendAnswer} data-found-answer={asking.id}>
              <p className="v2-found-seen">{FOUND.before}</p>
              <div className="v2-found-before"><GlassCard words={asking.body} writer={{ ...asking.writer, links: [], tag: null, letters: false }} added={asking.added} onRead={() => setReading({ post: asking })} /></div>
              <label className="v2-found-line v2-found-line-small" htmlFor="found-answer">{FOUND.answerTo(asking.writer.name)}</label>
              <textarea id="found-answer" value={answer} onChange={(e) => setAnswer(e.target.value)} maxLength={2000} rows={3} placeholder={FOUND.aFew} className="v2-found-field v2-found-field-short" />
              {ways && answer.trim() && (
                <input value={mark.name} onChange={(e) => setMark({ ...mark, name: e.target.value })} maxLength={40} placeholder={FOUND.name} aria-label={FOUND.name}
                  autoComplete="given-name" className="v2-found-input" data-found-answer-name />
              )}
              {answer.trim() && LASTING_LINE && <p className="v2-found-seen" data-lasting-line>{LASTING_LINE}</p>}
              {said && <p className="v2-found-said" role="alert">{said}</p>}
              <button type="submit" className="v2-found-place" disabled={!answer.trim() || busy} data-found-answer-send>{FOUND.answerSend}</button>
              <p className="v2-found-seen">{FOUND.answerThen}</p>
            </form>
          </div>
        )}

        {step === 1 && !asking && (
          <div className="v2-found-scene" data-found="fed">
            <Embers level={0.35} />
            {here && standing}
            {blessing && <p className="v2-found-blessing" data-found-blessing>{blessing}</p>}
            {posts.length > 0 && <Rising posts={posts} onRead={(post, writing) => setReading({ post, writing })} />}
            <p className="v2-found-line">{posts.length ? FOUND.fed : FOUND.unfed}</p>
            <p className="v2-found-under">{posts.length ? FOUND.fedUnder : FOUND.unfedUnder}</p>
          </div>
        )}

        {step === 2 && !here && (
          <div className="v2-found-scene" data-found="away">
            <Embers level={0.2} />
            <p className="v2-found-line">{FOUND.away}</p>
            <p className="v2-found-under">{FOUND.awayUnder}</p>
            <button type="button" className="v2-found-quiet" onClick={next}>{FOUND.deeperUnder}</button>
          </div>
        )}

        {step === 2 && here && (
          <div className="v2-found-scene" data-found="you" data-found-phase={phase}>
            <Embers level={phase === 'hold' ? hold.progress : placed ? 0.6 : 0.25} toward="centre" />

            {!open && phase === 'write' && (
              <>
                {standing}
                <p className="v2-found-under">{FOUND.closed}</p>
              </>
            )}

            {phase === 'story' && (
              <div className="v2-found-story" data-found-story>
                <p className="v2-found-kin-label">{title}</p>
                <div className="v2-found-story-read" tabIndex={0}>
                  {story.map((para) => <p key={para.slice(0, 24)}>{para}</p>)}
                </div>
                <button type="button" className="v2-found-place v2-found-story-back" onClick={() => setPhase('write')} data-found-story-back>
                  {body.trim() ? FOUND.backToWords : FOUND.writeNow}
                </button>
              </div>
            )}

            {open && phase === 'write' && (
              <div className="v2-found-words v2-found-page" data-found-words>
                {standing}
                {/* The piece warms as their words grow: love put into it, made visible (Adrian, 01:53 UTC 23 December 2026). */}
                <div className="v2-found-warm" style={{ '--w': warmth } as React.CSSProperties} aria-hidden="true">
                  <span className="v2-found-warm-glow"><SoftGlow level={0.2 + warmth * 0.6} /></span>
                  {art.coverImage && <ArtImage publicId={art.coverImage} alt="" variant="tile" className="v2-found-warm-art" />}
                </div>
                <label className="v2-found-line v2-found-line-small" htmlFor="found-words">{FOUND.feel}</label>
                {LASTING_LINE && <p className="v2-found-seen" data-lasting-line>{LASTING_LINE}</p>}
                <textarea id="found-words" value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} rows={4}
                  placeholder={FOUND.aFew} className="v2-found-field v2-found-field-short" />
                <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
                  <button type="button" className="v2-found-place" disabled={!body.trim()} onClick={() => setPhase('sign')} data-found-next>{FOUND.signNext}</button>
                  {story.length > 0 && <button type="button" className="v2-found-quiet" onClick={() => setPhase('story')} data-found-story-open>{FOUND.story}</button>}
                </div>
                {posts.some((p) => !p.mine) && (
                  <div className="v2-found-others" data-found-others>
                    <p className="v2-found-seen">{FOUND.others}</p>
                    <Rising posts={posts.filter((p) => !p.mine)} onRead={(post, writing) => setReading({ post, writing })} />
                  </div>
                )}
              </div>
            )}

            {phase === 'sign' && (
              <div className="v2-found-words" data-found-sign>
                <p className="v2-found-line">{FOUND.signLine}</p>
                <p className="v2-found-under">{FOUND.signUnder}</p>
                <div className="v2-found-mark">
                  <label className="sr-only" htmlFor="found-name">{FOUND.name}</label>
                  <input id="found-name" value={mark.name} onChange={(e) => setMark({ ...mark, name: e.target.value })} maxLength={40}
                    placeholder={FOUND.name} autoComplete="given-name" className="v2-found-input" data-found-name />
                  <label className="sr-only" htmlFor="found-instagram">{FOUND.instagram}</label>
                  <input id="found-instagram" value={mark.instagram} onChange={(e) => setMark({ ...mark, instagram: e.target.value })} maxLength={60}
                    placeholder={FOUND.instagram} autoCapitalize="none" autoCorrect="off" spellCheck={false} className="v2-found-input" data-found-instagram />
                  {/* An account shows its own links, chosen in its settings; these are for someone with none. */}
                  {ways && (
                    <>
                      <label className="sr-only" htmlFor="found-website">{FOUND.website}</label>
                      <input id="found-website" value={mark.website} onChange={(e) => setMark({ ...mark, website: e.target.value })} maxLength={300} inputMode="url"
                        placeholder={FOUND.website} autoComplete="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} className="v2-found-input" data-found-website />
                      <label className="sr-only" htmlFor="found-reach">{FOUND.email}</label>
                      <input id="found-reach" type="email" value={mark.email} onChange={(e) => setMark({ ...mark, email: e.target.value })} maxLength={254}
                        placeholder={FOUND.email} autoComplete="email" className="v2-found-input" data-found-reach />
                    </>
                  )}
                  {/* No person sees this field; a machine that fills it is quietly dropped. */}
                  <input aria-hidden="true" tabIndex={-1} autoComplete="off" name="fax" value={mark.fax}
                    onChange={(e) => setMark({ ...mark, fax: e.target.value })} className="v2-found-trap" />
                </div>
                <p className="v2-found-seen">{FOUND.seen}</p>
                {said && <p className="v2-found-said" role="alert">{said}</p>}
                <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
                  <button type="button" className="v2-found-place" onClick={toHold} data-found-to-hold>{FOUND.toHold}</button>
                  <button type="button" className="v2-found-quiet" onClick={() => setPhase('write')}>{FOUND.backToWords}</button>
                </div>
              </div>
            )}

            {phase === 'hold' && (
              <>
                <blockquote className="v2-found-mine" data-found-quote><GlassCard words={body} writer={asWriter(mark)} /></blockquote>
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
                  disabled={busy}
                  data-found-hold
                >
                  <span className="v2-found-hold-light"><SoftGlow level={0.25 + hold.progress * 0.75} /></span>
                  {art.coverImage && <span className="v2-found-hold-piece"><ArtImage publicId={art.coverImage} alt="" variant="tile" className="v2-found-hold-art" /></span>}
                  <span className="v2-found-hold-word">{FOUND.hold}</span>
                </button>
                <p className="v2-found-under">{FOUND.holdUnder}</p>
              </>
            )}

            {phase === 'placed' && (
              <div className="v2-found-words" data-found-placed>
                <div className="v2-found-bloom"><SoftGlow level={1} /></div>
                <p className="v2-found-line">{FOUND.held}</p>
                {left && <div className="v2-found-mine" data-found-left><GlassCard words={left.words} writer={left.writer} onRead={() => setReading({ post: { id: 'mine', body: left.words, createdAt: new Date().toISOString(), writer: left.writer } })} /></div>}
                {said && <p className="v2-found-said" role="status">{said}</p>}
                {left && <button type="button" className="v2-found-place" onClick={shareWords} data-found-share-words>{FOUND.shareWords}</button>}
                {left && <Link to="/words" className="v2-found-quiet" data-found-your-words>{ADDED.yours}</Link>}
                {/* The purpose of the whole flow (Adrian, 00:38 UTC 23 December 2026): they leave with a practice
                    for their own life. The practice comes first; the invitation to the grid sits quieter beneath it. */}
                <div className="v2-found-practice" data-found-practice>
                  <p className="v2-found-kin-label">{FOUND.practice}</p>
                  <p className="v2-found-practice-line">{FOUND.practiceLine}</p>
                </div>
                {/* Adrian, 00:37: an official invitation to begin their own story, for those truly aligned. No price and
                    no offer on this screen. The incentive (a gift or otherwise) is his to choose; it is not built. */}
                <div className="v2-found-invite" data-found-invite>
                  <p className="v2-found-kin-label">{FOUND.invite}</p>
                  <p className="v2-found-seen">{FOUND.inviteLine}</p>
                  <Link to="/creations" className="v2-found-quiet" data-found-invite-way>{FOUND.inviteWay}</Link>
                </div>
                <form className="v2-found-close" onSubmit={keepClose} data-found-close>
                  <p className="v2-found-kin-label">{FOUND.close}</p>
                  <p className="v2-found-seen">{FOUND.closeLine}</p>
                  {close === 'done' ? <p className="v2-found-said" role="status">{FOUND.closeDone}</p> : (
                    <>
                      <div className="v2-found-close-row">
                        <label className="sr-only" htmlFor="found-email">{FOUND.closeEmail}</label>
                        <input id="found-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={FOUND.closeEmail}
                          autoComplete="email" className="v2-found-input" data-found-email />
                        <button type="submit" className="v2-found-quiet" disabled={close === 'busy' || !email.trim()}>{FOUND.closeSend}</button>
                      </div>
                      <p className="v2-found-seen">{FOUND.closePrivate}</p>
                      {close !== 'idle' && close !== 'busy' && <p className="v2-found-said" role="alert">{close}</p>}
                    </>
                  )}
                </form>
              </div>
            )}

            {(phase === 'placed' || phase === 'write') && (
              <button type="button" className="v2-found-quiet" onClick={next} data-found-onward>{phase === 'placed' ? FOUND.onward : FOUND.notNow}</button>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="v2-found-scene" data-found="deeper">
            <Embers level={0.15} />
            <div className="v2-found-globe v2-found-globe-small" data-found="grid"><GlobeCanvas mode="behind" work={{ id: art.id, title }} decorative /></div>
            <p className="v2-found-line">{FOUND.grid}</p>
            <p className="v2-found-under">{FOUND.gridUnder}</p>
            {lightCount > 1 && <p className="v2-found-count" data-found-count>{FOUND.oneOf(lightCount)}</p>}
            <p className="v2-found-under v2-found-deeper-line">{FOUND.deeper}</p>
            <PiecePlaces art={art} at="fire" className="w-full" />
            <nav className="v2-found-ways" aria-label={FOUND.deeperUnder} data-wall-ways>
              <Link to="/creations" className="v2-wall-way" data-wall-way="own"><span className="v2-wall-way-name">{FOUND.own}</span><span className="v2-wall-way-line">{FOUND.ownLine}</span></Link>
              <a href={ADRIAN_INSTAGRAM} target="_blank" rel="noopener noreferrer" className="v2-wall-way" data-wall-way="follow"><span className="v2-wall-way-name">{FOUND.follow}</span><span className="v2-wall-way-line">{FOUND.followLine}</span></a>
            </nav>
            {kin.length > 0 && (
              <div className="v2-found-kin" data-found-kin>
                <p className="v2-found-kin-label">{FOUND.kin}</p>
                <ul>
                  {kin.map((k) => (
                    <li key={k.id}>
                      <Link to={piecePath(k)} aria-label={displayTitle(k)}>
                        <ArtImage publicId={k.coverImage} alt={altFor(k)} variant="tile" className="v2-found-kin-art" />
                        <span>{displayTitle(k)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link to="/commission" className="v2-found-quiet" data-found-made>{FOUND.made}</Link>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
              <button type="button" className="v2-found-quiet" onClick={share} data-found-share>{FOUND.share}</button>
              <a href="#leave" className="v2-found-quiet">{FOUND.read}</a>
            </div>
            {said && <p className="v2-found-said" role="status">{said}</p>}
          </div>
        )}

        {tapOn && <p className="v2-found-tap" aria-hidden="true"><span data-found-cue="tap">{FOUND.tap}</span><span data-found-cue="click">{FOUND.click}</span></p>}
      </div>
      <GuestReader reading={reading} onClose={() => setReading(null)} onSend={onLetter} />
    </section>
  );
};

export default FireFound;
