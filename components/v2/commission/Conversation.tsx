import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { heldForInquiry } from '../../../utils/v2/held';
import { useHeld } from '../foundation/useHeld';
import { INQUIRE_WORDS, sentWords, WHATSAPP_NUMBER } from './doors';

export interface Question {
  key: string;
  prompt: string;
  hint?: string;
  optional?: boolean;
  multiline?: boolean;
  type?: 'text' | 'email';
  /** Picked with one tap instead of typed, for example the budget ranges. */
  choices?: string[];
}

/**
 * One question at a time (features.md S12): a text field, Next and Back, never
 * a wall of form fields. The last screen shows "This is what will be sent",
 * then Send posts to the existing /api/inquire, the same endpoint and fields
 * as the inquiry page, so the studio email is unchanged. If sending fails, a
 * prepared email is offered instead.
 */
const Conversation: React.FC<{
  questions: Question[];
  commissionType: 'personal' | 'spatial';
  door: 'spaces' | 'personal';
  reference?: { id: string; title: string };
  /** Builds the vision text the studio reads from the answers. */
  compose: (answers: Record<string, string>) => string;
  location?: (answers: Record<string, string>) => string;
  timeline?: (answers: Record<string, string>) => string;
  /** Answers already known, for example the size picked on the piece page. */
  initial?: Record<string, string>;
}> = ({ questions, commissionType, door, reference, compose, location, timeline, initial }) => {
  const all: Question[] = useMemo(
    () => [
      ...questions,
      { key: 'name', prompt: 'And your name?', type: 'text' },
      { key: 'email', prompt: 'Where can Adrian write back to you?', hint: 'An email address.', type: 'email' },
    ],
    [questions],
  );
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>(() => ({ ...initial }));
  const [state, setState] = useState<'asking' | 'review' | 'sending' | 'sent' | 'error'>('asking');
  const [error, setError] = useState('');

  const q = all[step];
  const value = answers[q?.key] ?? '';
  const valid = (question: Question, v: string) =>
    question.optional || (question.type === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) : v.trim().length > 0);

  const { items: heldItems } = useHeld();
  const held = heldForInquiry(heldItems);
  const heldTitles = heldItems.map((i) => {
    const art = FULL_ARCHIVE.find((a) => a.id === i.workId);
    return `${art?.title ?? i.workId}${i.size ? ` · ${i.size}` : ''}`;
  });
  const message = compose(answers);
  const vision = message + (heldTitles.length ? `\n\nHeld: ${heldTitles.join(', ')}` : '');
  const body = {
    name: (answers.name ?? '').trim(),
    email: (answers.email ?? '').trim(),
    vision,
    commissionType,
    door,
    budget: (answers.budget ?? '').trim(),
    location: location?.(answers) ?? '',
    timeline: timeline?.(answers) ?? '',
    ...(reference ? { pieceId: reference.id, pieceTitle: reference.title } : {}),
    ...(held.length ? { held } : {}),
  };

  const mailto = `mailto:hello@adrianrasmussen.com?subject=${encodeURIComponent(`Commission Inquiry: ${commissionType === 'spatial' ? 'Spatial' : 'Personal'}`)}&body=${encodeURIComponent(
    [`Name: ${body.name}`, `Email: ${body.email}`, '', vision, body.location ? `Location: ${body.location}` : '', body.timeline ? `Timing: ${body.timeline}` : ''].filter(Boolean).join('\n'),
  )}`;

  const send = async () => {
    setState('sending');
    try {
      const res = await fetch('/api/inquire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error((data as { error?: string })?.error || 'Sending did not work.');
      }
      setState('sent');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sending did not work.');
      setState('error');
    }
  };

  if (state === 'sent') {
    const words = sentWords(door, body.budget);
    return (
      <div className="flex flex-col gap-4" role="status" data-sent>
        <p className="v2-caps text-lg text-v2-ink">{words.title}</p>
        <p className="font-body text-lg text-v2-ink">{words.line}</p>
        <p className="font-body text-base text-v2-ink-muted" data-sent-next>{words.next}</p>
        <p className="v2-data text-v2-ink-muted mt-4">While you wait</p>
        <div className="flex flex-wrap gap-x-6 gap-y-2 font-body">
          <Link to={words.suggest.to} className="v2-link">{words.suggest.label}</Link>
          <Link to="/writings" className="v2-link">Read the Writings</Link>
        </div>
        <button
          type="button"
          className="v2-word text-sm self-start mt-4"
          onClick={() => { setAnswers({ ...initial }); setStep(0); setState('asking'); }}
        >
          Send another message
        </button>
      </div>
    );
  }

  if (state === 'review' || state === 'sending' || state === 'error') {
    return (
      <div className="flex flex-col gap-6">
        <p className="v2-caps text-base text-v2-ink">This is what will be sent</p>
        <dl className="font-body text-base text-v2-ink flex flex-col gap-3">
          <div><dt className="v2-data text-v2-ink-muted">From</dt><dd>{body.name} · {body.email}</dd></div>
          {reference && <div><dt className="v2-data text-v2-ink-muted">About</dt><dd>{reference.title}</dd></div>}
          {body.budget && <div><dt className="v2-data text-v2-ink-muted">Budget</dt><dd>{body.budget}</dd></div>}
          {heldTitles.length > 0 && <div data-held-sent><dt className="v2-data text-v2-ink-muted">Held</dt><dd>{heldTitles.join(' · ')}</dd></div>}
          <div><dt className="v2-data text-v2-ink-muted">Message</dt><dd className="whitespace-pre-wrap">{message}</dd></div>
        </dl>
        <p className="font-body text-sm text-v2-ink-muted">A request is not a reservation. It starts a conversation.</p>
        {state === 'error' && (
          <p className="font-body text-sm text-v2-ink" role="alert">
            {error} <a href={mailto} className="v2-link">Send it as an email instead</a>.
          </p>
        )}
        <p className="font-body text-sm text-v2-ink-muted">
          Or write directly: <a href={`mailto:${INQUIRE_WORDS.email}`} className="v2-link">{INQUIRE_WORDS.email}</a>
          {' · '}<a href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noopener noreferrer" className="v2-link">WhatsApp</a>
        </p>
        <div className="flex items-center gap-6">
          <button type="button" className="v2-caps text-sm text-v2-ground bg-v2-brass hover:bg-v2-ink px-5 py-3 disabled:opacity-60" onClick={send} disabled={state === 'sending'}>
            {state === 'sending' ? 'Sending' : 'Send'}
          </button>
          <button type="button" className="v2-word text-sm" onClick={() => { setState('asking'); setStep(all.length - 1); }}>Back</button>
        </div>
      </div>
    );
  }

  const next = () => {
    if (!valid(q, value)) return;
    if (step === all.length - 1) setState('review');
    else setStep(step + 1);
  };

  const inputId = `q-${q.key}`;
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        next();
      }}
      data-conversation-step={step + 1}
    >
      <p className="v2-data text-v2-ink-muted">{step + 1} of {all.length}</p>
      <label id={`${inputId}-label`} htmlFor={q.choices ? undefined : inputId} className="font-body text-xl md:text-2xl text-v2-ink leading-snug">{q.prompt}</label>
      {q.hint && <p className="font-body text-sm text-v2-ink-muted -mt-3">{q.hint}{q.optional ? ' Optional.' : ''}</p>}
      {!q.hint && q.optional && <p className="font-body text-sm text-v2-ink-muted -mt-3">Optional.</p>}
      {q.choices ? (
        <div role="radiogroup" aria-labelledby={`${inputId}-label`} className="flex flex-wrap gap-3" data-choices>
          {q.choices.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={value === c}
              className="v2-word text-sm border border-v2-line px-4 aria-checked:border-v2-brass aria-checked:text-v2-ink"
              onClick={() => setAnswers({ ...answers, [q.key]: value === c ? '' : c })}
            >
              {c}
            </button>
          ))}
        </div>
      ) : q.multiline ? (
        <textarea
          id={inputId}
          key={inputId}
          className="v2-input min-h-32 resize-y"
          value={value}
          autoFocus={step > 0}
          onChange={(e) => setAnswers({ ...answers, [q.key]: e.target.value })}
        />
      ) : (
        <input
          id={inputId}
          key={inputId}
          type={q.type ?? 'text'}
          className="v2-input"
          value={value}
          autoFocus={step > 0}
          autoComplete={q.key === 'name' ? 'name' : q.key === 'email' ? 'email' : 'off'}
          onChange={(e) => setAnswers({ ...answers, [q.key]: e.target.value })}
        />
      )}
      <div className="flex items-center gap-6">
        <button type="submit" className="v2-caps text-sm text-v2-ground bg-v2-brass hover:bg-v2-ink px-5 py-3 disabled:opacity-60" disabled={!valid(q, value)}>
          Next
        </button>
        {step > 0 && <button type="button" className="v2-word text-sm" onClick={() => setStep(step - 1)}>Back</button>}
      </div>
    </form>
  );
};

export default Conversation;
