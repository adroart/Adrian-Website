import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import type { Artwork } from '../../../types';
import { img } from '../../../utils/media';
import { piecePath } from '../../../utils/pieceSlug';
import { DREAM_PROMPT, GARDEN_TIMES, askedGardenQuestions } from '../../../utils/gardenQuestions';
import type { DreamTier } from '../../collector/api';
import { COPY } from '../../collector/copy';
import { OWN_SLOT, gardenPlaced, gardenTiers, gardenWarmth, slotQuestion } from '../../collector/garden';
import { altFor, displayTitle } from '../workDisplay';
import { seriesLine } from './realPiece';

/*
 * The caretaker's own piece, large (Adrian, 20 December 2026: "it's this
 * center panel that you enter things into instead of a large beautiful piece
 * So it needs a newer design"; and the garden belongs only where someone has
 * a piece "to add it into to feed their fire", never on the page that sells it).
 *
 * The piece leads, at its true shape and as large as the screen allows, lit
 * by what has been placed in it. Its dream sits under it, as guests read it
 * first. His questions sit beside it under his three times, as lines of the
 * page, not boxes in a panel; opening one turns that side into the writing,
 * with the piece still there. Every word is his (COPY, utils/gardenQuestions):
 * this file changes only the look. It shows his walk-through's sample and
 * sends nothing; the live garden keeps his wired journey until this look is
 * agreed.
 */

type Placed = { body: string; tier: DreamTier };

/** Drafted 20 December 2026, not his. */
const SAMPLE = 'Sample: a caretaker’s own piece. Nothing here is sent.';
const LANDED = 'Placed. It lives with the piece now, and its light is warmer.';
const MARK: Record<DreamTier, string> = { shine: 'Shining with the piece', keep: 'Kept with the piece', seal: 'Sealed' };
const HOMES: DreamTier[] = ['shine', 'keep', 'seal'];
const T = COPY.garden;
const HOME_TITLE: Record<DreamTier, string> = { shine: T.tierShineTitle, keep: T.tierKeepTitle, seal: T.tierSealTitle };
const HOME_BODY: Record<DreamTier, string> = { shine: T.tierShineBody, keep: T.tierKeepBody, seal: T.tierSealBody };

function sampleGarden(): Map<number, Placed> {
  const placed = gardenPlaced(undefined);
  const tiers = gardenTiers(undefined);
  const out = new Map<number, Placed>();
  placed.forEach((body, slot) => { if (body) out.set(slot, { body, tier: tiers[slot] ?? 'shine' }); });
  return out;
}

const Mark: React.FC<{ tier: DreamTier }> = ({ tier }) => (
  <span className="v2-gp-mark" data-garden-mark={tier} data-lit={tier === 'shine' ? '1' : '0'}>{MARK[tier]}</span>
);

const GardenPiece: React.FC<{ art: Artwork }> = ({ art }) => {
  const [placed, setPlaced] = useState(sampleGarden);
  const [own, setOwn] = useState<Array<{ question: string; body: string }>>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [ownQuestion, setOwnQuestion] = useState('');
  const [tier, setTier] = useState<DreamTier>('shine');
  const [landed, setLanded] = useState<number | null>(null);
  const asked = useMemo(() => askedGardenQuestions(), []);
  const home = piecePath(art);
  const warmth = gardenWarmth(placed.size + own.length);
  const dream = placed.get(0);

  const begin = (slot: number) => {
    setOpen(slot);
    setText(slot > 0 && placed.get(slot) ? placed.get(slot)!.body : slot === 0 ? dream?.body ?? '' : '');
    setTier(placed.get(slot)?.tier ?? 'shine');
    setOwnQuestion('');
    setLanded(null);
  };
  // Opening a question or returning to the garden keeps the side in view: on a phone the piece sits above it.
  const side = useRef<HTMLElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const top = (side.current?.getBoundingClientRect().top ?? 0) + window.scrollY - 64;
    window.scrollTo({ top: window.matchMedia('(min-width: 1024px)').matches ? 0 : top, behavior: 'smooth' });
  }, [open]);
  const place = () => {
    if (open === null || !text.trim()) return;
    if (open === OWN_SLOT) {
      if (!ownQuestion.trim()) return;
      setOwn((was) => [...was, { question: ownQuestion.trim(), body: text.trim() }]);
    } else {
      setPlaced((was) => new Map(was).set(open, { body: text.trim(), tier: open === 0 ? 'shine' : tier }));
    }
    setLanded(open);
    setOpen(null);
  };

  const writing = open !== null ? slotQuestion(open) : null;
  const time = open !== null && open > 0 ? GARDEN_TIMES.find((t) => t.time === asked[open - 1]?.time)?.label : null;

  return (
    <div className="v2-gp" data-v2="garden-piece" data-writing={open === null ? undefined : String(open)} style={{ ['--gp-warmth' as string]: warmth.toFixed(2) }}>
      {/* the piece, large, lit by what it holds */}
      <section className="v2-gp-stage" aria-label={displayTitle(art)}>
        <div className="v2-gp-art">
          <span className="v2-gp-halo" aria-hidden data-garden-glow={warmth.toFixed(2)} />
          {art.coverImage && <img src={img(art.coverImage, { w: 2000 })} alt={altFor(art)} />}
        </div>
        <div className="v2-gp-caption">
          <p className="v2-data">{seriesLine(art)}</p>
          <p className="v2-gp-title">{displayTitle(art)}</p>
        </div>
      </section>

      <section ref={side} className="v2-gp-side" aria-label={COPY.page.rowGarden}>
        <p className="v2-data v2-gp-sample" data-garden-sample>{SAMPLE}</p>

        {writing ? (
          <div className="v2-gp-write" data-garden-write>
            <p className="v2-data">{open === 0 ? 'Its dream' : open === OWN_SLOT ? T.askOwn : time}</p>
            {open === OWN_SLOT ? (
              <input className="v2-gp-own" value={ownQuestion} onChange={(e) => setOwnQuestion(e.target.value)} placeholder={T.ownField} aria-label={T.ownField} maxLength={140} />
            ) : (
              <h1 className="v2-gp-question">{writing.text}</h1>
            )}
            <p className="v2-gp-guide">{writing.guide}</p>
            <textarea className="v2-gp-field" value={text} onChange={(e) => setText(e.target.value)} placeholder={T.answerHint} rows={6} aria-label={writing.text} autoFocus />

            {open === 0 ? (
              <p className="v2-gp-note">{COPY.ritual.note}</p>
            ) : (
              <fieldset className="v2-gp-homes">
                <legend className="v2-data">{T.whereLabel}</legend>
                {HOMES.map((h) => (
                  <label key={h} className="v2-gp-home" data-on={tier === h ? '1' : '0'}>
                    <input type="radio" name="home" checked={tier === h} onChange={() => setTier(h)} />
                    <span className="v2-gp-home-title">{HOME_TITLE[h]}</span>
                    {tier === h && <span className="v2-gp-home-body">{HOME_BODY[h]}</span>}
                  </label>
                ))}
              </fieldset>
            )}

            <div className="v2-gp-actions">
              <button type="button" className="v2-link" onClick={() => setOpen(null)}>{T.finishLater}</button>
              <button type="button" className="v2-gp-place" onClick={place} disabled={!text.trim() || (open === OWN_SLOT && !ownQuestion.trim())}>{T.place}</button>
            </div>
          </div>
        ) : (
          <>
            <h1 className="v2-heading v2-gp-head">{COPY.page.rowGarden}</h1>
            <p className="v2-gp-guide">{T.note}</p>
            {landed !== null && <p className="v2-gp-landed" data-garden-landed>{LANDED}</p>}

            {/* the dream leads, as guests read it first */}
            <button type="button" className="v2-gp-dream" data-garden-card="dream" onClick={() => begin(0)}>
              <span className="v2-data">Its dream</span>
              {dream ? (
                <>
                  <span className="v2-gp-dream-words">{dream.body}</span>
                  <span className="v2-gp-cite">{COPY.page.dreamCite}</span>
                </>
              ) : (
                <>
                  <span className="v2-gp-dream-words">{DREAM_PROMPT.text}</span>
                  <span className="v2-gp-guide">{DREAM_PROMPT.guide}</span>
                </>
              )}
            </button>

            {GARDEN_TIMES.map(({ time: t, label }) => (
              <div key={t} className="v2-gp-time" data-garden-time={t}>
                <p className="v2-data">{label}</p>
                <ul>
                  {asked.map((q, i) => {
                    if (q.time !== t) return null;
                    const slot = i + 1;
                    const answer = placed.get(slot);
                    return (
                      <li key={q.key}>
                        <button type="button" className="v2-gp-q" data-garden-card={q.key} data-answered={answer ? '1' : '0'} onClick={() => begin(slot)}>
                          <span className="v2-gp-q-text">{q.text}</span>
                          {answer && <span className="v2-gp-excerpt">{answer.body}</span>}
                          {answer && <Mark tier={answer.tier} />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}

            <div className="v2-gp-time">
              {own.length > 0 && <p className="v2-data">Your own questions</p>}
              <ul>
                {own.map((o) => (
                  <li key={o.question + o.body} className="v2-gp-q" data-answered="1">
                    <span className="v2-gp-q-text">{o.question}</span>
                    <span className="v2-gp-excerpt">{o.body}</span>
                  </li>
                ))}
                <li>
                  <button type="button" className="v2-gp-q v2-gp-ask" data-garden-card="own" onClick={() => begin(OWN_SLOT)}>
                    <span className="v2-gp-q-text">{T.own}</span>
                  </button>
                </li>
              </ul>
            </div>

            <Link to={home} className="v2-link v2-gp-back" data-caretaker-back>{COPY.page.back}</Link>
          </>
        )}
      </section>
    </div>
  );
};

export default GardenPiece;
