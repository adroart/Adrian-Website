import React, { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { useMetaTags } from '../../../hooks/useMetaTags';
import {
  GARDEN_WORDS,
  OWN_QUESTION_KEY,
  OWN_QUESTION_MAX,
  askedGardenQuestions,
  type GardenQuestion,
} from '../../../utils/gardenQuestions';
import { piecePath, resolvePiece } from '../../../utils/pieceSlug';
import { whenSaid } from '../../../utils/pieceWall';
import ArtImage from '../../ArtImage';
import NotFound from '../../NotFound';
import { altFor, displayTitle } from '../workDisplay';
import { useGarden, type GardenTier } from './useGarden';

/*
 * The garden, as a real page on desktop and phone (Adrian, 23:48 16 December:
 * the "Walk the garden" link showed the phone review of the system, "not what
 * is live and not the desktop version"). One piece, its questions, and the
 * three homes for words, in the garden's locked wording (GARDEN_WORDS, kept
 * identical to components/collector/copy.ts by a test). The piece stays in
 * view on a wide screen; on a phone the art sits small above the questions.
 *
 * It places answers through the same API as the caretaker's phone garden
 * (useGarden). Until the caretaker switch is on, or for anyone who does not
 * hold the piece, it is a sample garden that answers locally and sends nothing.
 */

const TIERS: ReadonlyArray<{ tier: GardenTier; title: string; body: string }> = [
  { tier: 'shine', title: GARDEN_WORDS.tierShineTitle, body: GARDEN_WORDS.tierShineBody },
  { tier: 'keep', title: GARDEN_WORDS.tierKeepTitle, body: GARDEN_WORDS.tierKeepBody },
  { tier: 'seal', title: GARDEN_WORDS.tierSealTitle, body: GARDEN_WORDS.tierSealBody },
];

const TIER_NAME: Record<GardenTier, string> = { shine: 'Shines', keep: 'Kept with the piece', seal: 'Sealed' };

const OWN: GardenQuestion = { key: OWN_QUESTION_KEY, text: GARDEN_WORDS.own, placeholder: false };

const GardenPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const art = resolvePiece(FULL_ARCHIVE, id);
  const garden = useGarden(params.get('instance'));
  const questions = useMemo(() => [...askedGardenQuestions(), OWN], []);
  const [openKey, setOpenKey] = useState<string>(questions[0].key);
  const [body, setBody] = useState('');
  const [own, setOwn] = useState('');
  const [tier, setTier] = useState<GardenTier>('shine');
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useMetaTags({ title: art ? `${displayTitle(art)}: its garden` : 'The garden' });
  if (!art) return <NotFound />;

  const open = questions.find((q) => q.key === openKey) ?? questions[0];
  const isOwn = open.key === OWN_QUESTION_KEY;
  // A home detail never shines (G48): where it hangs stays with the piece.
  const canShine = open.onWall !== false;
  const chosen = !canShine && tier === 'shine' ? 'keep' : tier;
  const countFor = (key: string) => garden.answers.filter((a) => a.questionKey === key).length;
  const ready = body.trim().length > 0 && (!isOwn || own.trim().length > 0);

  const choose = (key: string) => {
    setOpenKey(key);
    setNotice(null);
    document.getElementById('garden-compose')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    const failed = await garden.place({
      questionKey: open.key,
      question: open.text,
      ...(isOwn ? { ownQuestion: own.trim() } : {}),
      body: body.trim(),
      tier: chosen,
    });
    setBusy(false);
    if (failed) { setNotice(failed); return; }
    setBody('');
    setOwn('');
    setNotice(garden.mode === 'sample' ? 'Placed in this sample garden. Nothing was sent.' : 'Placed in the piece.');
  };

  return (
    <div className="max-w-7xl mx-auto px-5 md:px-8 pt-8 pb-24 grid gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16" data-v2="garden" data-garden-mode={garden.mode}>
      {/* The piece leads, in view while you write. */}
      <figure className="lg:sticky lg:top-24 self-start flex lg:flex-col gap-4 items-center lg:items-stretch">
        <div className="w-28 sm:w-40 lg:w-full shrink-0 bg-v2-raised [&>div]:h-full">
          {art.coverImage && <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="product" className="w-full h-auto object-contain" />}
        </div>
        <figcaption className="flex flex-col gap-1 min-w-0">
          <span className="font-display text-xl text-v2-title">{displayTitle(art)}</span>
          <Link to={piecePath(art)} className="self-start v2-link font-body text-sm">Back to the piece</Link>
        </figcaption>
      </figure>

      <div className="flex flex-col gap-10 min-w-0">
        <header className="flex flex-col gap-3">
          <h1 className="v2-heading">{GARDEN_WORDS.title}</h1>
          <p className="v2-reading text-v2-ink-muted">{GARDEN_WORDS.note}</p>
          {garden.mode === 'sample' && <span className="v2-sample-stamp self-start" data-sample-stamp>Sample</span>}
        </header>

        <div className="grid gap-8 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          {/* Its questions: pick any, in any order, now or across years. */}
          <ol className="flex flex-col border-t border-v2-line self-start" data-garden-questions>
            {questions.map((q, i) => {
              const n = countFor(q.key);
              const on = q.key === open.key;
              return (
                <li key={q.key}>
                  <button
                    type="button"
                    onClick={() => choose(q.key)}
                    aria-pressed={on}
                    data-garden-question={q.key}
                    className={`w-full flex items-baseline gap-4 py-3 border-b border-v2-line text-left transition-colors ${on ? 'text-v2-title' : 'text-v2-ink hover:text-v2-title'}`}
                  >
                    <span className="v2-data text-v2-ink-muted tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                    <span className={`font-body text-lg flex-1 ${q.key === OWN_QUESTION_KEY ? 'italic' : ''} ${on ? 'underline decoration-v2-ink-muted underline-offset-[6px]' : ''}`}>{q.text}</span>
                    {n > 0 && <span className="v2-data text-v2-ink-muted" data-garden-count>{n === 1 ? 'answered' : `${n} answers`}</span>}
                  </button>
                </li>
              );
            })}
          </ol>

          {/* The question, opened: the words, then where they live. */}
          <form id="garden-compose" onSubmit={submit} className="v2-kraft flex flex-col gap-5 p-5 md:p-7 scroll-mt-24 self-start" data-garden-compose>
            {isOwn ? (
              <label className="flex flex-col gap-2">
                <span className="v2-dream-card-label m-0">{GARDEN_WORDS.own}</span>
                <input
                  value={own}
                  onChange={(e) => setOwn(e.target.value.slice(0, OWN_QUESTION_MAX))}
                  className="bg-transparent border-b border-v2-line-strong py-2 font-display text-2xl text-v2-title outline-none focus:border-v2-title"
                  placeholder="Your question"
                  data-garden-own
                />
              </label>
            ) : (
              <h2 className="font-display text-2xl md:text-3xl text-v2-title" data-garden-open>{open.text}</h2>
            )}
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={7}
              className="w-full bg-transparent border border-v2-line-strong p-4 font-body text-lg leading-relaxed text-v2-ink outline-none focus:border-v2-title resize-y"
              placeholder="In as many words as it takes."
              aria-label={isOwn ? 'Your answer' : open.text}
              data-garden-body
            />
            <fieldset className="flex flex-col gap-3">
              <legend className="v2-dream-card-label mb-3">Where it lives</legend>
              <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-1">
                {TIERS.map((t) => {
                  const off = t.tier === 'shine' && !canShine;
                  return (
                    <label key={t.tier} className={`v2-garden-home ${chosen === t.tier ? 'is-on' : ''} ${off ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`} data-garden-tier={t.tier}>
                      <input type="radio" name="tier" value={t.tier} checked={chosen === t.tier} disabled={off} onChange={() => setTier(t.tier)} className="sr-only" />
                      <span className="font-body text-v2-title">{t.title}</span>
                      <span className="font-body text-sm text-v2-ink-muted leading-snug">{off ? 'This one stays with the piece.' : t.body}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <div className="flex flex-wrap items-center gap-4">
              <button type="submit" disabled={!ready || busy} className="v2-caretaker-action disabled:opacity-50" data-garden-place>
                Place it in the piece
              </button>
              {notice && <p className="font-body text-sm text-v2-ink" role="status" data-garden-notice>{notice}</p>}
            </div>
          </form>
        </div>

        {/* What it holds so far, newest first. */}
        {garden.answers.length > 0 && (
          <section aria-labelledby="garden-holds" className="flex flex-col gap-5 border-t border-v2-line pt-8">
            <h2 id="garden-holds" className="v2-data text-v2-ink-muted">What it holds</h2>
            <ul className="flex flex-col gap-6" data-garden-answers>
              {[...garden.answers].reverse().map((a) => (
                <li key={a.id} className="flex flex-col gap-1.5" data-garden-answer={a.tier}>
                  <p className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <span className="v2-data text-v2-ink-muted">{a.question}</span>
                    <span className="font-body text-sm italic text-v2-ink-muted">{TIER_NAME[a.tier]} · {whenSaid(a.placedAt)}</span>
                  </p>
                  <p className="font-body text-lg leading-relaxed text-v2-ink whitespace-pre-line">{a.tier === 'seal' ? 'Sealed. The piece holds it.' : a.body}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
};

export default GardenPage;
