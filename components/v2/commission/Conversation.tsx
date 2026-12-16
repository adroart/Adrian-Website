import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { heldForInquiry } from '../../../utils/v2/held';
import { useHeld } from '../foundation/useHeld';
import { INQUIRE_WORDS, sentWords, WHATSAPP_NUMBER } from './doors';

export interface Question {
  key: string;
  prompt: string;
  hint?: string;
  placeholder?: string;
  optional?: boolean;
  multiline?: boolean;
  /** Picked with one tap instead of typed, for example the budget ranges. */
  choices?: string[];
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * The conversation (features.md S12), in the live inquiry page's words. One
 * question at a time, never a wall of fields: what has been said stays above
 * as a short record, each line one touch from being changed, and a thin line
 * shows how far along it is. The last step asks for a name and an email under
 * "This is what will be sent", then "Start the conversation" posts to the
 * existing /api/inquire, the same endpoint and fields as the inquiry page, so
 * the studio email is unchanged. If sending fails, a prepared email is offered.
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
  // The questions, then one last step for who is asking.
  const last = questions.length;
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>(() => ({ ...initial }));
  const [state, setState] = useState<'asking' | 'sending' | 'sent' | 'error'>('asking');
  const [error, setError] = useState('');
  const [tried, setTried] = useState(false);
  const moved = useRef(false);
  const field = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null);
  const form = useRef<HTMLFormElement | null>(null);

  const q = questions[step] as Question | undefined;
  const value = q ? answers[q.key] ?? '' : '';
  const set = (key: string, v: string) => setAnswers((a) => ({ ...a, [key]: v }));
  const firstOptional = useMemo(() => questions.findIndex((x) => x.optional), [questions]);

  // Moving between steps puts the cursor in the new field; arriving on the page does not.
  useEffect(() => {
    if (!moved.current) return;
    field.current?.focus({ preventScroll: true });
    // Keep the question in view as the record above it grows.
    form.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [step]);
  const go = (to: number) => {
    moved.current = true;
    setTried(false);
    setStep(to);
  };

  // The answer grows with what is written, like the live page's field.
  useEffect(() => {
    const el = field.current;
    if (el instanceof HTMLTextAreaElement) {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [value, step]);

  const { items: heldItems } = useHeld();
  const held = heldForInquiry(heldItems);
  const heldTitles = heldItems.map((i) => {
    const art = FULL_ARCHIVE.find((a) => a.id === i.workId);
    return `${art?.title ?? i.workId}${i.size ? ` · ${i.size}` : ''}`;
  });
  const message = compose(answers);
  const vision = message + (heldTitles.length ? `\n\nHeld: ${heldTitles.join(', ')}` : '');
  const name = (answers.name ?? '').trim();
  const email = (answers.email ?? '').trim();
  const body = {
    name,
    email,
    vision,
    commissionType,
    door,
    budget: (answers.budget ?? '').trim(),
    location: location?.(answers) ?? '',
    timeline: timeline?.(answers) ?? '',
    ...(reference ? { pieceId: reference.id, pieceTitle: reference.title } : {}),
    ...(held.length ? { held } : {}),
  };

  const mailto = `mailto:${INQUIRE_WORDS.email}?subject=${encodeURIComponent(`Commission Inquiry: ${commissionType === 'spatial' ? 'Spatial' : 'Personal'}`)}&body=${encodeURIComponent(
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
      <div className="flex flex-col gap-4 v2c-step" role="status" data-sent>
        <p className="v2c-voice">{words.title}</p>
        <p className="font-body text-lg text-v2-ink leading-relaxed">{words.line}</p>
        <p className="font-body text-lg text-v2-ink-muted leading-relaxed" data-sent-next>{words.next}</p>
        <div className="border-t border-v2-line mt-4 pt-6 flex flex-col gap-3">
          <p className="v2-data text-v2-ink-muted">{INQUIRE_WORDS.whileYouWait}</p>
          <div className="flex flex-wrap gap-x-6 gap-y-2 font-body text-lg">
            <Link to={words.suggest.to} className="v2-link">{words.suggest.label}</Link>
            <Link to="/writings" className="v2-link">Read the Writings</Link>
          </div>
        </div>
        <button
          type="button"
          className="v2-word text-xs self-start mt-2"
          onClick={() => { setAnswers({ ...initial }); setStep(0); setTried(false); setState('asking'); }}
        >
          {INQUIRE_WORDS.another}
        </button>
      </div>
    );
  }

  const sending = state === 'sending';
  const answered = questions.slice(0, step).filter((x) => (answers[x.key] ?? '').trim());
  const nameMissing = tried && !name;
  const emailMissing = tried && !EMAIL.test(email);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (q) {
      if (!q.optional && !value.trim()) { setTried(true); return; }
      go(step + 1);
      return;
    }
    if (!name || !EMAIL.test(email)) { setTried(true); return; }
    void send();
  };

  const inputId = q ? `q-${q.key}` : 'q-name';
  const total = last + 1;
  return (
    <form ref={form} className="flex flex-col gap-7 scroll-my-20" onSubmit={submit} noValidate data-conversation-step={step + 1}>
      <div className="flex items-center gap-4" aria-hidden="true" data-progress>
        <span className="flex-1 flex gap-1">
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className="v2c-progress" data-done={i < step ? '' : undefined} data-now={i === step ? '' : undefined} />
          ))}
        </span>
        <span className="v2-data text-v2-ink-muted">{step + 1} of {total}</span>
      </div>
      <p className="sr-only" role="status">Step {step + 1} of {total}</p>

      {(answered.length > 0 || !q) && (
        <div className="flex flex-col gap-4" data-said>
          {!q && <p className="v2-data text-v2-ink">This is what will be sent</p>}
          <dl className="flex flex-col">
            {!q && reference && (
              <div className="v2c-said"><dt className="v2-data text-v2-ink-muted">About</dt><dd>{reference.title}</dd></div>
            )}
            {answered.map((x) => (
              <div key={x.key} className="v2c-said">
                <dt className="v2-data text-v2-ink-muted">{x.prompt}</dt>
                <dd className="whitespace-pre-wrap">{(answers[x.key] ?? '').trim()}</dd>
                <button type="button" className="v2-word text-xs" onClick={() => go(questions.indexOf(x))} disabled={sending} aria-label={`${INQUIRE_WORDS.change}: ${x.prompt}`}>
                  {INQUIRE_WORDS.change}
                </button>
              </div>
            ))}
            {!q && heldTitles.length > 0 && (
              <div className="v2c-said" data-held-sent><dt className="v2-data text-v2-ink-muted">Held</dt><dd>{heldTitles.join(' · ')}</dd></div>
            )}
          </dl>
          {!q && heldTitles.length > 0 && <p className="font-body text-sm text-v2-ink-muted">A request is not a reservation. It starts a conversation.</p>}
        </div>
      )}

      {q ? (
        <div className="flex flex-col gap-3 v2c-step" key={q.key}>
          {q.optional && (
            <p className="v2-data text-v2-ink">
              {INQUIRE_WORDS.optional}
              {step === firstOptional && <span className="text-v2-ink-muted"> · {INQUIRE_WORDS.optionalHelp}</span>}
            </p>
          )}
          <label id={`${inputId}-label`} htmlFor={q.choices ? undefined : inputId} className="font-body text-lg text-v2-ink">{q.prompt}</label>
          {q.choices ? (
            <div role="radiogroup" aria-labelledby={`${inputId}-label`} className="grid grid-cols-2 gap-px bg-v2-line border border-v2-line" data-choices>
              {q.choices.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={value === c}
                  className="v2c-choice"
                  onClick={() => set(q.key, value === c ? '' : c)}
                >
                  {c}
                </button>
              ))}
            </div>
          ) : q.multiline ? (
            <textarea
              ref={(el) => { field.current = el; }}
              id={inputId}
              rows={2}
              className="v2-input resize-none overflow-hidden"
              value={value}
              placeholder={q.placeholder}
              aria-describedby={q.hint ? `${inputId}-hint` : undefined}
              aria-invalid={tried && !value.trim() ? true : undefined}
              onChange={(e) => set(q.key, e.target.value)}
            />
          ) : (
            <input
              ref={(el) => { field.current = el; }}
              id={inputId}
              type="text"
              className="v2-input"
              value={value}
              placeholder={q.placeholder}
              autoComplete="off"
              aria-describedby={q.hint ? `${inputId}-hint` : undefined}
              onChange={(e) => set(q.key, e.target.value)}
            />
          )}
          {q.hint && <p id={`${inputId}-hint`} className="font-body text-sm text-v2-ink-muted">{q.hint}</p>}
          {tried && !q.optional && !value.trim() && <p className="font-body text-sm text-v2-ink" role="alert">Please share your vision</p>}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-x-8 gap-y-6 v2c-step" key="who">
          <div className="flex flex-col gap-2">
            <label htmlFor="q-name" className="font-body text-lg text-v2-ink">{INQUIRE_WORDS.nameLabel}</label>
            <input
              ref={(el) => { field.current = el; }}
              id="q-name"
              type="text"
              className="v2-input"
              value={answers.name ?? ''}
              autoComplete="name"
              aria-invalid={nameMissing || undefined}
              onChange={(e) => set('name', e.target.value)}
            />
            {nameMissing && <p className="font-body text-sm text-v2-ink" role="alert">Please enter your name</p>}
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="q-email" className="font-body text-lg text-v2-ink">{INQUIRE_WORDS.emailLabel}</label>
            <input
              id="q-email"
              type="email"
              className="v2-input"
              value={answers.email ?? ''}
              autoComplete="email"
              aria-invalid={emailMissing || undefined}
              onChange={(e) => set('email', e.target.value)}
            />
            {emailMissing && <p className="font-body text-sm text-v2-ink" role="alert">{email ? 'Please enter a valid email' : 'Please enter your email'}</p>}
          </div>
        </div>
      )}

      {state === 'error' && (
        <p className="font-body text-sm text-v2-ink" role="alert">
          {error} <a href={mailto} className="v2-link">Send via email instead</a>.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <button type="submit" className="v2c-send" disabled={sending}>
          {q ? 'Next' : sending ? 'Sending...' : INQUIRE_WORDS.start}
        </button>
        {step > 0 && <button type="button" className="v2-word text-xs" onClick={() => go(step - 1)} disabled={sending}>Back</button>}
      </div>

      <p className="font-body text-sm text-v2-ink-muted">
        {INQUIRE_WORDS.direct} <a href={`mailto:${INQUIRE_WORDS.email}`} className="v2-link">{INQUIRE_WORDS.email}</a>
        {' · '}<a href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noopener noreferrer" className="v2-link">WhatsApp</a>
      </p>
    </form>
  );
};

export default Conversation;
