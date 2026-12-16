import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { img } from '../../../utils/media';
import { DOOR_COPY as T } from './copy';
import {
  DOOR_PHOTO_MAX_BYTES, DOOR_STEPS, EMPTY_ANSWERS, OPTIONAL_STEPS, canAdvance, filterPieces, sendDoor,
  type DoorAnswers, type DoorStepKey,
} from './doorFlow';

/**
 * The door for pieces Adrian has lost track of (canon/why/totality.md 8.3,
 * ticket G3). Reached from "Do you live with one of these?" on a piece page
 * and the Atlas, with ?piece=<id> when it came from one piece, and from "I
 * don't have a code" on the code page.
 *
 * One question a screen. The look here is a plain stand-in on the version 2
 * ground; the steps and sending live in doorFlow.ts and every word in copy.ts,
 * so the dress can change without touching either.
 */
const DoorPage: React.FC = () => {
  const [params] = useSearchParams();
  const preset = FULL_ARCHIVE.find((a) => a.id === params.get('piece'));
  useMetaTags({ title: T.invite, description: T.title });

  const [answers, setAnswers] = useState<DoorAnswers>({ ...EMPTY_ANSWERS, artworkId: preset?.id ?? '' });
  const [index, setIndex] = useState(preset ? 1 : 0);
  const [query, setQuery] = useState('');
  const [state, setState] = useState<'asking' | 'sending' | 'sent' | 'failed' | 'too_large'>('asking');

  const step: DoorStepKey = DOOR_STEPS[index];
  const chosen = FULL_ARCHIVE.find((a) => a.id === answers.artworkId);
  const pieces = useMemo(() => filterPieces(FULL_ARCHIVE, query).slice(0, 60), [query]);
  const set = <K extends keyof DoorAnswers>(key: K, value: DoorAnswers[K]) => setAnswers((a) => ({ ...a, [key]: value }));
  const next = () => setIndex((i) => Math.min(DOOR_STEPS.length - 1, i + 1));
  const back = () => setIndex((i) => Math.max(0, i - 1));

  const send = async () => {
    setState('sending');
    const result = await sendDoor(answers);
    setState(result === 'sent' ? 'sent' : result);
  };

  if (state === 'sent') {
    return (
      <div data-v2="door" className="min-h-[80svh] flex items-center justify-center px-6">
        <p className="v2-heading text-center max-w-[30ch]" role="status">{T.sent}</p>
      </div>
    );
  }

  const field = 'w-full bg-transparent border-b border-v2-line py-3 font-body text-lg text-v2-ink outline-none focus:border-v2-ink';
  const prompt = step === 'review' ? T.review : T.steps[step].prompt;
  const hint = step === 'review' ? T.privacy : 'hint' in T.steps[step] ? (T.steps[step] as { hint?: string }).hint : undefined;

  return (
    <div data-v2="door" className="min-h-[80svh] max-w-3xl mx-auto px-5 md:px-8 py-12 flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <p className="v2-data text-v2-ink-muted">{T.invite}</p>
        <h1 className="v2-title">{T.title}</h1>
      </header>

      <form
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          if (step === 'review') void send();
          else if (canAdvance(step, answers)) next();
        }}
      >
        <div>
          <h2 className="font-body text-xl text-v2-ink">{prompt}</h2>
          {hint && <p className="v2-data text-v2-ink-muted mt-2">{hint}</p>}
        </div>

        {/* the hidden field a person never fills */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true"
          value={answers.website} onChange={(e) => set('website', e.target.value)}
          style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, opacity: 0 }} />

        {step === 'piece' && (
          <div className="flex flex-col gap-4">
            <label className="v2-data text-v2-ink-muted" htmlFor="door-search">{T.search}</label>
            <input id="door-search" className={field} value={query} onChange={(e) => setQuery(e.target.value)} />
            <ul className="grid grid-cols-3 md:grid-cols-5 gap-3 max-h-[46svh] overflow-y-auto" aria-label={T.steps.piece.prompt}>
              {pieces.map((w) => (
                <li key={w.id}>
                  <button type="button" onClick={() => { set('artworkId', w.id); next(); }}
                    aria-pressed={answers.artworkId === w.id}
                    className={`w-full text-left ${answers.artworkId === w.id ? 'outline outline-1 outline-v2-ink' : ''}`}>
                    <img src={img(w.coverImage, { w: 320 })} alt={w.title} loading="lazy" className="w-full aspect-square object-cover" />
                    <span className="v2-data text-v2-ink-muted block mt-1">{w.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {step === 'when' && <input className={field} value={answers.cameWhen} maxLength={200} onChange={(e) => set('cameWhen', e.target.value)} aria-label={T.steps.when.prompt} autoFocus />}
        {step === 'where' && <input className={field} value={answers.cameWhere} maxLength={200} onChange={(e) => set('cameWhere', e.target.value)} aria-label={T.steps.where.prompt} autoFocus />}
        {step === 'story' && <textarea className={`${field} min-h-32`} value={answers.story} maxLength={4000} onChange={(e) => set('story', e.target.value)} aria-label={T.steps.story.prompt} autoFocus />}
        {step === 'photo' && (
          <div className="flex flex-col gap-3">
            <label className="v2-data text-v2-ink cursor-pointer underline underline-offset-4">
              {answers.photo ? answers.photo.name : T.choose}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
                onChange={(e) => set('photo', e.target.files?.[0] ?? null)} />
            </label>
            {answers.photo && answers.photo.size > DOOR_PHOTO_MAX_BYTES && <p role="alert" className="v2-data text-v2-ink">{T.photoTooLarge}</p>}
          </div>
        )}
        {step === 'name' && <input className={field} value={answers.name} maxLength={200} autoComplete="name" onChange={(e) => set('name', e.target.value)} aria-label={T.steps.name.prompt} autoFocus />}
        {step === 'email' && <input className={field} type="email" value={answers.email} maxLength={254} autoComplete="email" onChange={(e) => set('email', e.target.value)} aria-label={T.steps.email.prompt} autoFocus />}
        {step === 'review' && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 font-body text-v2-ink">
            <dt className="v2-data text-v2-ink-muted">Piece</dt><dd>{chosen?.title ?? answers.artworkId}</dd>
            {answers.cameWhen.trim() && (<><dt className="v2-data text-v2-ink-muted">When</dt><dd>{answers.cameWhen}</dd></>)}
            {answers.cameWhere.trim() && (<><dt className="v2-data text-v2-ink-muted">Where</dt><dd>{answers.cameWhere}</dd></>)}
            {answers.story.trim() && (<><dt className="v2-data text-v2-ink-muted">Story</dt><dd className="whitespace-pre-wrap">{answers.story}</dd></>)}
            {answers.photo && (<><dt className="v2-data text-v2-ink-muted">Photograph</dt><dd>{answers.photo.name}</dd></>)}
            <dt className="v2-data text-v2-ink-muted">Name</dt><dd>{answers.name}</dd>
            <dt className="v2-data text-v2-ink-muted">Email</dt><dd>{answers.email}</dd>
          </dl>
        )}

        {(state === 'failed' || state === 'too_large') && (
          <p role="alert" className="v2-data text-v2-ink">{state === 'too_large' ? T.photoTooLarge : T.failed}</p>
        )}

        <div className="flex items-center gap-6">
          {index > 0 && <button type="button" onClick={back} className="v2-data text-v2-ink-muted">{T.back}</button>}
          {step !== 'piece' && (
            <button type="submit" disabled={!canAdvance(step, answers) || state === 'sending'}
              className="v2-data text-v2-ink border border-v2-line px-5 py-3 disabled:opacity-50">
              {step === 'review' ? T.send : OPTIONAL_STEPS.has(step) && !hasValue(step, answers) ? T.skip : T.next}
            </button>
          )}
        </div>
      </form>
    </div>
  );
};

function hasValue(step: DoorStepKey, a: DoorAnswers): boolean {
  if (step === 'when') return Boolean(a.cameWhen.trim());
  if (step === 'where') return Boolean(a.cameWhere.trim());
  if (step === 'story') return Boolean(a.story.trim());
  if (step === 'photo') return Boolean(a.photo);
  return true;
}

export default DoorPage;
