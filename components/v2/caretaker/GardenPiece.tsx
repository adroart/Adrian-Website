import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FULL_ARCHIVE } from '../../../data/mockData';

import type { Artwork } from '../../../types';
import { img } from '../../../utils/media';
import { piecePath } from '../../../utils/pieceSlug';
import { DREAM_PROMPT, GARDEN_TIMES, askedGardenQuestions, type GardenTime } from '../../../utils/gardenQuestions';
import { dayOf, type AddedWords } from '../../../utils/yourWords';
import { ADDED, AddedList } from '../words/Added';
import type { DreamTier } from '../../collector/api';
import { COPY } from '../../collector/copy';
import { LASTING_LINE } from '../../../data/v2/lastingLine';
import { OWN_SLOT, gardenPlaced, gardenTiers, gardenWarmth, slotQuestion } from '../../collector/garden';
import { altFor, displayTitle } from '../workDisplay';
import { seriesLine } from './realPiece';
import PiecePlaces from '../foundation/PiecePlaces';
import PieceFireDoor from '../wall/PieceFireDoor';
import { ulCardNumber } from '../../../utils/universalLanguage';
import { FROM_CARD, questionsForPiece, type RingQuestion } from '../../../utils/gardenGroups';
import { OWN_STARTERS, WHY_DOORS, WHY_KEY, pieceQuestions } from '../../../utils/gardenPieceQuestions';

/*
 * Feeding your piece (Adrian, 20 and 22 December 2026). Not a form: "a dream of
 * empowering your life and putting it into something that you love and feeding
 * it ... not just like a text, but like a inspiring project that we are a part of."
 *
 * The piece sits at the heart, breathing a light that warms with everything
 * placed in it. Around it, his questions are lights on a ring under his three
 * times (honoring the past, living in the present, creating for the future);
 * an answered one burns and is threaded to the piece. Behind it all, a sky
 * with one faint light for every piece of his, each held by someone: the
 * project the caretaker is part of. Opening a light is a quiet moment: the
 * piece dims and rises, the question takes the room, and placing the words
 * sends them into the piece as a spark, and its glow grows.
 *
 * Every word is his (COPY, utils/gardenQuestions); only the lines marked
 * drafted below are new. It shows the sample and sends nothing.
 */

type Placed = { body: string; tier: DreamTier; added?: AddedWords[] };
type Mode = 'garden' | 'write' | 'placing';

/** Drafted 22 December 2026, not his. */
const SAMPLE = 'Sample. Nothing here is sent.';
const TOUCH = 'Touch a light to answer it';
const DREAM_LABEL = 'The dream it holds';
const PLANT_IT = 'Plant it';
const LANDED = 'Placed. It lives with the piece now, and its light is warmer.';
const MARK: Record<DreamTier, string> = { shine: 'Shining with the piece', keep: 'Kept with the piece', seal: 'Sealed' };
const HOMES: DreamTier[] = ['shine', 'keep', 'seal'];
const T = COPY.garden;
const HOME_TITLE: Record<DreamTier, string> = { shine: T.tierShineTitle, keep: T.tierKeepTitle, seal: T.tierSealTitle };
const HOME_BODY: Record<DreamTier, string> = { shine: T.tierShineBody, keep: T.tierKeepBody, seal: T.tierSealBody };

/** the sample's answers, each on the light that asks its question here */
function sampleGarden(asked: RingQuestion[]): Map<number, Placed> {
  const placed = gardenPlaced(undefined);
  const tiers = gardenTiers(undefined);
  const out = new Map<number, Placed>();
  const twelve = askedGardenQuestions();
  placed.forEach((body, from) => {
    if (!body) return;
    const slot = from === 0 ? 0 : asked.findIndex((q) => q.key === twelve[from - 1]?.key) + 1;
    if (from === 0 || slot > 0) out.set(slot, { body, tier: tiers[from] ?? 'shine' });
  });
  return out;
}

/** a stable 0..1 from a string, so each piece keeps its place in the sky */
function seeded(text: string, salt: number): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h >>> 0) % 100000) / 100000;
}

/**
 * The sky: a scatter of small lights, one for some of the pieces in his
 * archive, each fixed in place and twinkling now and then. Kept sparse and
 * quiet (Adrian 22 December: "not as extreme... twinkling... not as many").
 * Still under reduced motion.
 */
const core0 = [255, 244, 222].join(', ');
const soft0 = [243, 231, 207].join(', ');
const Sky: React.FC<{ ids: string[] }> = ({ ids }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return undefined;
    const stars = ids.map((id) => ({
      x: seeded(id, 1), y: seeded(id, 2), r: 0.6 + seeded(id, 3) * 1.0,
      phase: seeded(id, 4) * Math.PI * 2, speed: 0.15 + seeded(id, 5) * 0.35,
    }));
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // the light's colours live in master.css (--gx-star, --gx-star-soft) as "r, g, b"
    const css = getComputedStyle(el);
    const core = css.getPropertyValue('--gx-star').trim() || core0;
    const soft = css.getPropertyValue('--gx-star-soft').trim() || soft0;
    let frame = 0;
    const draw = (t: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = el.clientWidth; const h = el.clientHeight;
      if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) { el.width = Math.round(w * dpr); el.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const time = still ? 0 : t / 1000;
      const small = w < 640 ? 0.75 : 1;
      for (const s of stars) {
        const x = s.x * w;
        const y = s.y * h;
        // mostly faint; now and then one brightens and fades again
        const pulse = 0.5 + 0.5 * Math.sin(time * s.speed + s.phase);
        const a = 0.16 + 0.56 * pulse ** 6;
        const reach = s.r * 3.5 * small * (1 + 0.4 * pulse ** 6);
        const g = ctx.createRadialGradient(x, y, 0, x, y, reach);
        g.addColorStop(0, `rgba(${core}, ${a})`);
        g.addColorStop(0.3, `rgba(${soft}, ${a * 0.35})`);
        g.addColorStop(1, `rgba(${soft}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, reach, 0, Math.PI * 2); ctx.fill();
      }
      if (!still) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [ids]);
  return <canvas ref={canvas} className="gx-sky" aria-hidden data-garden-sky={ids.length} />;
};

/**
 * Where each question's light sits on the ring: three arcs, past to the
 * left, present above, future to the right, and an open gap below.
 * Degrees, 0 = straight up, clockwise.
 */
function ringAngles(times: GardenTime[]): number[] {
  const count: Record<GardenTime, number> = { past: 0, present: 0, future: 0 };
  times.forEach((t) => { count[t] += 1; });
  // a fuller present opens a little wider, so its lights never crowd
  const top = count.present > 5 ? 37 : 30;
  const arcs: Record<GardenTime, [number, number]> = { past: [-145, -50], present: [-top, top], future: [50, 145] };
  const seen: Record<GardenTime, number> = { past: 0, present: 0, future: 0 };
  return times.map((t) => {
    const [a, b] = arcs[t];
    const n = count[t];
    const i = seen[t]++;
    return n === 1 ? (a + b) / 2 : a + ((b - a) * i) / (n - 1);
  });
}
const TIME_ANGLE: Record<GardenTime, number> = { past: -97, present: 0, future: 97 };

const GardenPiece: React.FC<{ art: Artwork }> = ({ art }) => {
  // every piece's own, its card's three, and the groups Adrian placed on it (G66)
  const asked = useMemo(() => questionsForPiece(art.id, art.coverImage ? ulCardNumber(art.coverImage) : null), [art.id, art.coverImage]);
  const [placed, setPlaced] = useState(() => sampleGarden(asked));
  const [own, setOwn] = useState<Array<{ question: string; body: string }>>([]);
  const [mode, setMode] = useState<Mode>('garden');
  const [open, setOpen] = useState<number | null>(null);
  const [near, setNear] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [ownQuestion, setOwnQuestion] = useState('');
  const [tier, setTier] = useState<DreamTier>('shine');
  const [why, setWhy] = useState<string | null>(null);
  const [flare, setFlare] = useState(0);
  const [lit, setLit] = useState<number | null>(null);
  const spark = useRef<HTMLSpanElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const heart = useRef<HTMLDivElement>(null);

  const angles = useMemo(() => ringAngles(asked.map((q) => q.time)), [asked]);
  const warmth = gardenWarmth(placed.size + own.length);
  // what the piece itself carries: its first paragraph, and its companion card
  const about = (art.longDescription || art.description || '').split(/\n{2,}/).find(Boolean) ?? '';
  const hasCard = art.coverImage ? pieceQuestions(ulCardNumber(art.coverImage)).length > 0 : false;
  // one light for every third piece in the archive: a few, never a crowd
  const sky = useMemo(() => FULL_ARCHIVE.map((w) => w.id).filter((id, i) => id !== art.id && i % 3 === 0), [art.id]);
  const dream = placed.get(0);

  const begin = (slot: number) => {
    setOpen(slot);
    setNear(null);
    // what was placed stays as it was placed: opening it again offers an empty field to add to it (G78)
    setText('');
    setTier(placed.get(slot)?.tier ?? 'shine');
    setOwnQuestion('');
    setWhy(null);
    setMode('write');
  };
  const close = () => { setMode('garden'); setOpen(null); };

  useEffect(() => {
    if (mode !== 'write') return undefined;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setMode('garden'); setOpen(null); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode]);

  const place = () => {
    if (open === null || !text.trim() || (open === OWN_SLOT && !ownQuestion.trim())) return;
    const slot = open;
    const body = text.trim();
    const question = ownQuestion.trim();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // the words become a spark and fly into the piece, which is in view
    if (window.scrollY > 0) window.scrollTo({ top: 0 });
    const from = field.current?.getBoundingClientRect();
    const to = heart.current?.getBoundingClientRect();
    const s = spark.current;
    setMode('placing');
    if (s && from && to && !still) {
      s.style.transition = 'none';
      s.style.transform = `translate(${from.left + from.width / 2}px, ${from.top + from.height / 2}px) scale(1.4)`;
      s.style.opacity = '1';
      requestAnimationFrame(() => requestAnimationFrame(() => {
        s.style.transition = 'transform 1.05s cubic-bezier(.55,0,.25,1), opacity 1.05s cubic-bezier(.9,0,1,1)';
        s.style.transform = `translate(${to.left + to.width / 2}px, ${to.top + to.height / 2}px) scale(.4)`;
        s.style.opacity = '0';
      }));
    }
    window.setTimeout(() => {
      if (slot === OWN_SLOT) setOwn((was) => [...was, { question, body }]);
      else setPlaced((was) => {
        const before = was.get(slot);
        return new Map(was).set(slot, before
          ? { ...before, added: [...(before.added ?? []), { id: `${slot}-${before.added?.length ?? 0}`, body, createdAt: new Date().toISOString() }] }
          : { body, tier: slot === 0 ? 'shine' : tier });
      });
      setFlare((n) => n + 1);
      setLit(slot);
      setMode('garden');
      setOpen(null);
    }, still ? 0 : 1000);
  };

  const askedAt = (slot: number | null) => (slot !== null && slot > 0 ? asked[slot - 1] : undefined);
  const askedOpen = askedAt(open);
  const writing = open === null ? null : askedOpen ? { text: askedOpen.text, guide: askedOpen.guide ?? '' } : slotQuestion(open);
  // a light names where it comes from, its card or its group, before its time
  const withSource = (label: string | null | undefined, slot: number | null) => [askedAt(slot)?.source, label].filter(Boolean).join(' · ');
  const time = open !== null && open > 0 ? GARDEN_TIMES.find((t) => t.time === asked[open - 1]?.time)?.label : null;
  const standing = open !== null && open !== OWN_SLOT ? placed.get(open) : undefined;
  const whisper = near !== null ? asked[near - 1] : null;
  const whisperAnswer = near !== null ? placed.get(near) : undefined;

  return (
    <div className="gx" data-v2="garden-piece" data-mode={mode} style={{ ['--warmth' as string]: warmth.toFixed(3) }}>
      {/* The page's name, for anyone listening to it: the piece is a picture here. */}
      <h1 className="sr-only">{displayTitle(art)}</h1>
      <Sky ids={sky} />
      <span ref={spark} className="gx-spark" aria-hidden />

      <div className="gx-stage" aria-hidden={mode !== 'garden' ? true : undefined}>
        <div className="gx-heart-wrap">
          <div ref={heart} className="gx-heart" data-garden-glow={warmth.toFixed(2)}>
            <span key={`flare-${flare}`} className="gx-halo gx-halo-far" data-flare={flare > 0 ? '1' : '0'} aria-hidden />
            <span className="gx-halo gx-halo-near" aria-hidden />
            {art.coverImage && <img className="gx-art" src={img(art.coverImage, { w: 1600 })} alt={altFor(art)} />}

            <svg className="gx-threads" viewBox="-100 -100 200 200" aria-hidden>
              {asked.map((q, i) => {
                if (!placed.get(i + 1)) return null;
                const a = (angles[i] * Math.PI) / 180;
                return <line key={q.key} x1={Math.sin(a) * 58} y1={-Math.cos(a) * 58} x2={Math.sin(a) * 80} y2={-Math.cos(a) * 80} data-garden-strand={q.key} data-tier={placed.get(i + 1)!.tier} />;
              })}
            </svg>

            {GARDEN_TIMES.map(({ time: t, label }) => (
              <span key={t} className="gx-time" style={{ ['--a' as string]: `${TIME_ANGLE[t]}deg` }} data-garden-time={t}><span>{label}</span></span>
            ))}

            {asked.map((q, i) => {
              const slot = i + 1;
              const answer = placed.get(slot);
              return (
                <button
                  key={q.key}
                  type="button"
                  className="gx-seed"
                  style={{ ['--a' as string]: `${angles[i]}deg` }}
                  data-garden-card={q.key}
                  data-from-card={q.source === FROM_CARD ? '1' : undefined}
                  data-answered={answer ? '1' : '0'}
                  data-tier={answer?.tier}
                  data-lit={lit === slot ? '1' : '0'}
                  data-near={near === slot ? '1' : '0'}
                  aria-label={answer ? `${q.text} (${MARK[answer.tier]})` : q.text}
                  onClick={() => begin(slot)}
                  onMouseEnter={() => setNear(slot)}
                  onMouseLeave={() => setNear((n) => (n === slot ? null : n))}
                  onFocus={() => setNear(slot)}
                  onBlur={() => setNear((n) => (n === slot ? null : n))}
                >
                  <span className="gx-seed-core" />
                  {answer && <span className="gx-mark" data-garden-mark={answer.tier}>{MARK[answer.tier]}</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* under the piece: what a light asks as you come near it, otherwise the piece's dream */}
        <div className="gx-words">
          {whisper ? (
            <div className="gx-whisper" data-garden-whisper key={whisper.key}>
              <p className="gx-eyebrow">{withSource(GARDEN_TIMES.find((t) => t.time === whisper.time)?.label, near)}</p>
              <p className="gx-ask">{whisper.text}</p>
              {whisperAnswer && <p className="gx-answer">{whisperAnswer.body}</p>}
              {whisperAnswer?.added?.slice(-1).map((more) => <p key={more.id} className="gx-answer"><span className="gx-eyebrow">{ADDED.on(dayOf(more.createdAt))}</span>{more.body}</p>)}
            </div>
          ) : (
            <button type="button" className="gx-dream" data-garden-card="dream" onClick={() => begin(0)}>
              <span className="gx-eyebrow">{dream ? DREAM_LABEL : DREAM_PROMPT.text}</span>
              <span className="gx-dream-words">{dream ? dream.body : DREAM_PROMPT.guide}</span>
              <span className="gx-cite">{dream ? COPY.page.dreamCite : PLANT_IT}</span>
            </button>
          )}
        </div>

        <div className="gx-foot">
          {lit !== null && <p className="gx-landed" data-garden-landed key={`landed-${flare}`}>{LANDED}</p>}
          <p className="gx-hint">{TOUCH}</p>
          <button type="button" className="gx-own" data-garden-card="own" onClick={() => begin(OWN_SLOT)}>{T.own}</button>
          {own.map((o) => (
            <p key={o.question + o.body} className="gx-own-answer"><span>{o.question}</span>{o.body}</p>
          ))}
          {/* the same fire, fed by guests: a garden and its fire are one place (23 December) */}
          <PieceFireDoor code={art.id} className="gx-own" sample />
          <p className="gx-title"><span className="gx-eyebrow">{seriesLine(art)}</span><span className="gx-name">{displayTitle(art)}</span></p>
          {about && <p className="gx-about" data-garden-about>{about}</p>}
          <PiecePlaces art={art} at="dream" className="w-full" />
          <div className="gx-ways">
            <Link to={piecePath(art)} className="gx-back" data-caretaker-back>{COPY.page.back}</Link>
            <span className="gx-sample" data-garden-sample>{SAMPLE}</span>
          </div>
        </div>
      </div>

      {/* the quiet moment: the question takes the room, the piece waits above it */}
      {writing && mode !== 'garden' && (
        <div className="gx-write" role="dialog" aria-modal="true" aria-label={writing.text} data-garden-write>
          <p className="gx-eyebrow">{open === 0 ? DREAM_LABEL : open === OWN_SLOT ? T.askOwn : withSource(time, open)}</p>
          {open === OWN_SLOT ? (
            <textarea className="gx-ask gx-ask-big gx-own-field" value={ownQuestion} onChange={(e) => setOwnQuestion(e.target.value.replace(/\n/g, ' '))} placeholder={T.ownField} aria-label={T.ownField} maxLength={140} rows={2} autoFocus />
          ) : (
            <h1 className="gx-ask gx-ask-big">{writing.text}</h1>
          )}
          {open === OWN_SLOT && (
            <div className="gx-chips" data-garden-starters>
              {OWN_STARTERS.map((line) => (
                <button key={line} type="button" className="gx-chip" data-on={ownQuestion === line ? '1' : '0'} onClick={() => setOwnQuestion(line)}>{line}</button>
              ))}
            </div>
          )}
          {open !== null && open > 0 && asked[open - 1]?.key === WHY_KEY ? (
            <>
              <div className="gx-chips" role="radiogroup" aria-label={writing.text} data-garden-why>
                {WHY_DOORS.filter((d) => !d.cardOnly || hasCard).map((d) => (
                  <button key={d.key} type="button" role="radio" aria-checked={why === d.key} className="gx-chip" data-on={why === d.key ? '1' : '0'} onClick={() => setWhy(why === d.key ? null : d.key)}>{d.label}</button>
                ))}
              </div>
              {why ? (
                <div className="gx-follow" key={why} data-garden-follow>
                  {WHY_DOORS.find((d) => d.key === why)?.questions.map((q) => <p key={q.key} className="gx-guide">{q.text}</p>)}
                </div>
              ) : writing.guide && <p className="gx-guide">{writing.guide}</p>}
            </>
          ) : (
            writing.guide && <p className="gx-guide">{writing.guide}</p>
          )}
          {standing && (
            <div className="gx-standing" data-garden-standing>
              <p className="gx-standing-words">{standing.body}</p>
              <AddedList added={standing.added} wordsClass="gx-standing-words" />
            </div>
          )}
          {LASTING_LINE && (open === 0 || tier === 'shine') && <p className="gx-guide" data-lasting-line>{LASTING_LINE}</p>}
          <textarea
            ref={field}
            className="gx-field"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={standing ? ADDED.add : T.answerHint}
            rows={4}
            aria-label={standing ? ADDED.add : writing.text}
            autoFocus={open !== OWN_SLOT}
            data-fading={mode === 'placing' ? '1' : '0'}
          />
          {standing ? (
            <p className="gx-guide" data-garden-standing-home>{MARK[standing.tier]}</p>
          ) : open === 0 ? (
            <p className="gx-guide">{COPY.ritual.note}</p>
          ) : (
            <div className="gx-homes">
              <p className="gx-eyebrow">{T.whereLabel}</p>
              <div className="gx-home-row" role="radiogroup" aria-label={T.whereLabel}>
                {HOMES.map((h) => (
                  <button key={h} type="button" role="radio" aria-checked={tier === h} className="gx-home" data-on={tier === h ? '1' : '0'} onClick={() => setTier(h)}>
                    <span className="gx-home-title"><span className="gx-home-dot" />{HOME_TITLE[h]}</span>
                    <span className="gx-home-body">{HOME_BODY[h]}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="gx-actions">
            <button type="button" className="gx-later" onClick={close}>{T.finishLater}</button>
            <button type="button" className="gx-place" onClick={place} disabled={mode === 'placing' || !text.trim() || (open === OWN_SLOT && !ownQuestion.trim())}>{standing ? ADDED.place : T.place}</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default GardenPiece;
