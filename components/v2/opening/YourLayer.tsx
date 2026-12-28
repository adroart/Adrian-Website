import React, { useCallback, useEffect, useRef, useState } from 'react';

import { cutoutAt } from '../../../data/v2/cutouts';
import { OPENING_LAYER } from '../../../data/v2/openingWords';
import { useAccount } from '../../../lib/account/useAccount';
import type { Artwork } from '../../../types';
import { guestToken } from '../../../utils/fireGuest';
import { WALL_ERRORS, readPieceWall, type WallThread } from '../../../utils/pieceWall';
import ArtImage from '../../ArtImage';
import { isPreview } from '../foundation/isPreview';
import { useReducedMotion } from '../foundation/useReducedMotion';
import HonestLabel from '../foundation/HonestLabel';
import { GlassCard } from '../wall/GuestBook';
import SoftGlow from '../wall/SoftGlow';
import { altFor } from '../workDisplay';
import LayerLight, { type LayerLightHandle } from './LayerLight';

/** How many people's words stand beside the piece once yours are in it. */
const OTHERS = 2;
/** The light grows with each person and never shows how many (G5): soft-capped, brighter always, never full. */
const glowOf = (people: number) => 0.28 + 0.6 * (1 - Math.exp(-people / 9));

/**
 * After the globe, the piece comes back out of its light and asks one small
 * question. A few words, from anywhere and with no account (utils/afar.ts),
 * turn to light and settle along one of its curves; the piece glows a little
 * more, and the words others left stand beside yours. Adrian, 28 December
 * 2026: "have it be an invitation for participation."
 */
const YourLayer: React.FC<{ work: Artwork }> = ({ work }) => {
  const account = useAccount();
  const reduced = useReducedMotion();
  const section = useRef<HTMLElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const light = useRef<LayerLightHandle>(null);
  const after = useRef<HTMLDivElement>(null);
  const [posts, setPosts] = useState<WallThread[]>([]);
  /** The wall answered; on a preview without it, words stay on this screen. */
  const [open, setOpen] = useState<boolean | null>(null);
  const [form, setForm] = useState({ words: '', name: '', fax: '' });
  const [step, setStep] = useState<'ask' | 'sending' | 'flying' | 'given'>('ask');
  const [said, setSaid] = useState<string | null>(null);
  const [mine, setMine] = useState<WallThread | null>(null);
  const address = `/api/wall/${encodeURIComponent(work.id)}`;
  const src = cutoutAt(work, 780);

  const { fetchAuthed, isSignedIn } = account;
  const read = useCallback(async (): Promise<WallThread[] | null> => {
    try {
      const token = guestToken();
      const response = await fetchAuthed(address, { headers: { Accept: 'application/json', ...(token ? { 'X-Fire-Guest': token } : {}) } });
      const wall = response.ok ? readPieceWall(await response.json()) : null;
      setOpen(Boolean(wall));
      if (wall) setPosts(wall.posts);
      return wall?.posts ?? null;
    } catch {
      setOpen(false);
      return null;
    }
  }, [address, fetchAuthed]);

  // Nothing is asked of the server until the piece is on its way.
  useEffect(() => {
    const el = section.current;
    if (!el || typeof IntersectionObserver === 'undefined') { void read(); return undefined; }
    const watch = new IntersectionObserver((seen) => {
      if (!seen.some((s) => s.isIntersecting)) return;
      watch.disconnect();
      void read();
    }, { rootMargin: '100% 0px' });
    watch.observe(el);
    return () => watch.disconnect();
  }, [read]);

  useEffect(() => { img.current = picture.current?.querySelector('img') ?? null; });

  const put = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: e.target.value });

  const send = async (): Promise<string | null> => {
    const body = form.words.trim();
    if (!open) return isPreview() ? null : 'The piece could not be reached. Try again in a moment.';
    const token = guestToken();
    if (!isSignedIn && !token) return 'This browser keeps nothing, so the words cannot be placed from here.';
    const response = await fetchAuthed(address, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(token ? { 'X-Fire-Guest': token } : {}) },
      body: JSON.stringify(isSignedIn
        ? { action: 'post', body }
        : { action: 'guest-post', body, ...(form.name.trim() ? { name: form.name.trim() } : {}), ...(form.fax ? { fax: form.fax } : {}) }),
    }).catch(() => null);
    if (response?.ok) return null;
    const code = await response?.json().then((b: { error?: string }) => b.error ?? '').catch(() => '') ?? '';
    return WALL_ERRORS[code] ?? 'Something went wrong. Try again in a moment.';
  };

  const give = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = form.words.trim();
    const from = field.current?.getBoundingClientRect();
    if (!body || !from || step !== 'ask') return;
    setSaid(null);
    setStep('sending');
    const failed = await send();
    if (failed) { setSaid(failed); setStep('ask'); return; }
    const before = new Set(posts.map((p) => p.id));
    const now = open ? await read() : null;
    const placed: WallThread = now?.find((p) => p.mine && !before.has(p.id)) ?? {
      id: `here-${Date.now()}`, body, createdAt: new Date().toISOString(), mine: true, answers: [],
      writer: { name: form.name.trim() || 'Someone', tag: null, links: [], guest: true, afar: true },
    };
    if (!now) setPosts((all) => [placed, ...all]);
    setMine(placed);
    setStep('flying');
    // On a phone the piece may be above the words: bring it into sight so they can be seen to arrive.
    const top = picture.current?.getBoundingClientRect().top ?? 0;
    if (top < 56) picture.current?.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
    await light.current?.give(body, from, placed.id);
    setForm({ words: '', name: '', fax: '' });
    setStep('given');
    after.current?.focus({ preventScroll: true });
  };

  // Someone who comes back from the same device finds their own words here.
  const kept = mine ?? posts.find((p) => p.mine) ?? null;
  const [again, setAgain] = useState(false);
  const showing = step === 'given' || (step === 'ask' && kept !== null && !again && !form.words);
  const others = posts.filter((p) => p.id !== kept?.id && !p.mine).slice(0, OTHERS);
  const settled = posts.map((p) => p.id);
  const people = new Set(posts.map((p) => (p.mine ? 'mine' : p.id))).size;

  const glow = glowOf(step === 'flying' ? people - 1 : people);

  return (
    <section ref={section} aria-labelledby="your-layer-heading" className="v2-your-layer" style={{ '--glow': glow.toFixed(3) } as React.CSSProperties} data-your-layer={showing ? 'given' : step}>
      <div className="v2-your-layer-piece" ref={picture}>
        <span className="v2-your-layer-glow" aria-hidden="true"><SoftGlow level={glow} motes={false} /></span>
        <ArtImage publicId={work.coverImage} alt={altFor(work)} variant="gallery" className="v2-your-layer-art" />
      </div>
      <div className="v2-your-layer-side">
        {!showing ? (
          <form onSubmit={give} className="v2-your-layer-form" data-layer-form>
            <h2 id="your-layer-heading" className="v2-heading">{OPENING_LAYER.question}</h2>
            <label className="sr-only" htmlFor="layer-words">{OPENING_LAYER.words}</label>
            <textarea ref={field} id="layer-words" value={form.words} onChange={put('words')} readOnly={step !== 'ask'} maxLength={280} rows={3} placeholder={OPENING_LAYER.start} className="v2-found-field" />
            <label className="sr-only" htmlFor="layer-name">{OPENING_LAYER.name}</label>
            {!isSignedIn && <input id="layer-name" value={form.name} onChange={put('name')} readOnly={step !== 'ask'} maxLength={40} autoComplete="given-name" placeholder={OPENING_LAYER.name} className="v2-found-field" />}
            {/* No person sees this field; a machine that fills it is quietly dropped. */}
            <input aria-hidden="true" tabIndex={-1} autoComplete="off" name="fax" value={form.fax} onChange={put('fax')} className="v2-found-trap" />
            <p className="v2-your-layer-note">{OPENING_LAYER.seen}</p>
            {said && <p className="v2-your-layer-note" role="alert">{said}</p>}
            <button type="submit" className="v2-found-place" disabled={!form.words.trim() || step !== 'ask'}>{OPENING_LAYER.place}</button>
          </form>
        ) : (
          <div ref={after} tabIndex={-1} className="v2-your-layer-given" data-layer-given>
            <h2 id="your-layer-heading" className="sr-only">{OPENING_LAYER.question}</h2>
            <p className="font-body text-base md:text-lg leading-relaxed text-v2-ink" role="status">{OPENING_LAYER.kept}</p>
            <ul className="v2-your-layer-words">
              {[...(kept ? [kept] : []), ...others].map((p) => (
                <li key={p.id} data-layer-mine={p.id === kept?.id || undefined}>
                  <GlassCard words={p.body} writer={p.writer} createdAt={p.createdAt} from={p.from} />
                </li>
              ))}
            </ul>
            {!open && <HonestLabel kind="placeholder">On this preview your words stay on this screen</HonestLabel>}
            <button type="button" className="v2-glass-way self-start" onClick={() => { setAgain(true); setMine(null); setStep('ask'); }}>{OPENING_LAYER.more}</button>
          </div>
        )}
      </div>
      {src && <LayerLight ref={light} src={src} target={img} layers={settled} own={kept?.id ?? null} still={reduced} />}
    </section>
  );
};

export default YourLayer;
