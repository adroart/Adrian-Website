import React, { useState } from 'react';
import { Link } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { LAUNCH_FLAGS } from '../../../launchFlags';
import { heldForInquiry } from '../../../utils/v2/held';
import HonestLabel from '../foundation/HonestLabel';
import { isPreview } from '../foundation/isPreview';
import { useHeld } from '../foundation/useHeld';
import { arriveAtSent } from './arriveAtSent';
import NotEmailed from './NotEmailed';
import { EXPECT_STEPS, INQUIRE_WORDS, sentWords, WHATSAPP_NUMBER } from './doors';
import Estimate, { Boxes, ESTIMATE_WORDS, type EstimateState } from './Estimate';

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
 * The conversation, laid out so it cannot be missed (Adrian, 16 December
 * 2026: "how can we make it more prominent and easy not to miss... I'm more
 * of a box man"). A craft paper panel on the dark page; every field a box, all in
 * view, in four numbered parts: what wants to exist, the range (his own
 * "Find your range" estimate, where it is switched on), the optional details,
 * and who is asking. Beside it "Your inquiry" gathers what will be sent as it
 * is filled in, with what happens next. It posts to the existing /api/inquire
 * with the same fields as the live inquiry page, so the studio email is
 * unchanged. If sending fails, a prepared email is offered.
 */
const Conversation: React.FC<{
  questions: Question[];
  commissionType: 'personal' | 'spatial';
  door: 'spaces' | 'personal';
  forText: string;
  reference?: { id: string; title: string; card?: number };
  /** Builds the vision text the studio reads from the answers. */
  compose: (answers: Record<string, string>) => string;
  location?: (answers: Record<string, string>) => string;
  timeline?: (answers: Record<string, string>) => string;
  /** Answers already known, for example the size picked on the piece page. */
  initial?: Record<string, string>;
  /** Whether this door offers the estimate at all (artworks do). */
  estimate?: boolean;
  /** The piece itself stands beside the form with its name, so the first part asks instead of naming it again. */
  beside?: boolean;
  /** Too big or too dear for a figure: arranging a call or writing comes first (H38). */
  talk?: boolean;
  /** What was chosen on the piece's page and the price shown there, so the visitor sees it is sent. */
  chose?: string[];
}> = ({ questions, commissionType, door, forText, reference, compose, location, timeline, initial, estimate, beside, talk, chose = [] }) => {
  const [answers, setAnswers] = useState<Record<string, string>>(() => ({ ...(talk ? { talk: 'Arrange a call' } : {}), ...initial }));
  const [state, setState] = useState<'asking' | 'sending' | 'sent' | 'error'>('asking');
  const [error, setError] = useState('');
  const [tried, setTried] = useState(false);
  const [unsent, setUnsent] = useState(false);
  const [est, setEst] = useState<EstimateState | null>(null);
  const set = (key: string, v: string) => setAnswers((a) => ({ ...a, [key]: v }));

  // His estimate is off on the live site until he has tuned it; the preview shows it, labelled.
  const preview = isPreview();
  const showEstimate = !!estimate && (LAUNCH_FLAGS.pricingExplorer || preview);

  const required = questions.filter((x) => !x.optional);
  const optional = questions.filter((x) => x.optional && x.key !== 'when');

  const { items: heldItems } = useHeld();
  const held = heldForInquiry(heldItems);
  const heldTitles = heldItems.map((i) => {
    const art = FULL_ARCHIVE.find((a) => a.id === i.workId);
    return `${art?.title ?? i.workId}${i.size ? ` · ${i.size}` : ''}`;
  });
  const estimateText = showEstimate && est?.chosen
    ? `Estimate explored: ${est.lines.map((l) => `${l.label}: ${l.value}`).join(', ')}.${est.range ? ` ${ESTIMATE_WORDS.rangeLabel}: ${est.range}.` : ''}`
    : '';
  const message = compose(answers);
  const vision = [message, estimateText, heldTitles.length ? `Saved: ${heldTitles.join(', ')}` : ''].filter(Boolean).join('\n\n');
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
    ...(reference?.card !== undefined ? { source: 'mandalacodes', cardNumber: reference.card } : {}),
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
      // Kept by the studio, but the email that tells Adrian did not go out.
      const result = await res.json().catch(() => ({}));
      setUnsent((result as { emailed?: boolean })?.emailed === false);
      setState('sent');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sending did not work.');
      setState('error');
    }
  };

  if (state === 'sent') {
    const words = sentWords(door, body.budget, answers.talk === 'Arrange a call');
    return (
      <div ref={arriveAtSent} tabIndex={-1} className="v2c-sent flex flex-col gap-4 max-w-2xl" role="status" data-sent>
        <p className="v2c-voice">{words.title}</p>
        {unsent ? <NotEmailed mailto={mailto} /> : <p className="v2c-read">{words.line}</p>}
        <p className="v2c-read text-v2-paper-muted" data-sent-next>{words.next}</p>
        <div className="border-t border-v2-paper-muted/30 mt-4 pt-6 flex flex-col gap-3">
          <p className="v2c-label">{INQUIRE_WORDS.whileYouWait}</p>
          <div className="flex flex-wrap gap-x-6 gap-y-2 v2c-read">
            <Link to={words.suggest.to} className="v2-link">{words.suggest.label}</Link>
            <Link to="/writings" className="v2-link">Read the Writings</Link>
          </div>
        </div>
        <button
          type="button"
          className="v2-word text-xs self-start mt-2"
          onClick={() => { setAnswers({ ...(talk ? { talk: 'Arrange a call' } : {}), ...initial }); setTried(false); setState('asking'); }}
        >
          {INQUIRE_WORDS.another}
        </button>
      </div>
    );
  }

  const sending = state === 'sending';
  const missing = (x: Question) => tried && !(answers[x.key] ?? '').trim();
  const nameMissing = tried && !name;
  const emailMissing = tried && !EMAIL.test(email);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const bad = required.some((x) => !(answers[x.key] ?? '').trim()) || !name || !EMAIL.test(email);
    if (bad) {
      setTried(true);
      const form = e.currentTarget;
      requestAnimationFrame(() => (form.querySelector('[aria-invalid="true"]') as HTMLElement | null)?.focus());
      return;
    }
    void send();
  };

  const field = (x: Question) => {
    const id = `q-${x.key}`;
    if (x.choices) {
      return (
        <div key={x.key} data-choices>
          <Boxes label={x.prompt} value={answers[x.key] ?? ''} options={x.choices.map((c) => ({ value: c, label: c }))} onChange={(v) => set(x.key, answers[x.key] === v ? '' : v)} />
        </div>
      );
    }
    return (
      <div key={x.key} className="flex flex-col gap-2">
        <label htmlFor={id} className="v2c-label">{x.prompt}</label>
        {x.multiline ? (
          <textarea
            id={id}
            rows={5}
            className="v2c-box"
            value={answers[x.key] ?? ''}
            placeholder={x.placeholder}
            aria-describedby={x.hint ? `${id}-hint` : undefined}
            aria-invalid={missing(x) && !x.optional ? true : undefined}
            onChange={(e) => set(x.key, e.target.value)}
          />
        ) : (
          <input
            id={id}
            type="text"
            className="v2c-box"
            value={answers[x.key] ?? ''}
            placeholder={x.placeholder}
            autoComplete="off"
            aria-describedby={x.hint ? `${id}-hint` : undefined}
            onChange={(e) => set(x.key, e.target.value)}
          />
        )}
        {x.hint && <p id={`${id}-hint`} className="font-body text-sm text-v2-paper-muted">{x.hint}</p>}
        {missing(x) && !x.optional && <p className="font-body text-sm text-v2-paper-ink" role="alert">Please share your vision</p>}
      </div>
    );
  };

  let n = 0;
  const part = (title: string, note: string | null, children: React.ReactNode, extra?: React.ReactNode) => {
    n += 1;
    return (
      <fieldset className="v2c-part" disabled={sending}>
        <legend className="v2c-part-title">
          <span className="v2c-part-number" aria-hidden="true">{n}</span>
          <span>{title}</span>
        </legend>
        {note && <p className="font-body text-sm text-v2-paper-muted -mt-2">{note}</p>}
        {extra}
        {children}
      </fieldset>
    );
  };

  // The piece and its size go along in the message the visitor starts themselves.
  const about = reference ? `${reference.title}${initial?.size ? `, ${initial.size}` : ''}` : '';
  const direct = (
    <>
      <a href={`mailto:${INQUIRE_WORDS.email}${about ? `?subject=${encodeURIComponent(about)}` : ''}`} className="v2-link">{INQUIRE_WORDS.email}</a>
      {' · '}<a href={`https://wa.me/${WHATSAPP_NUMBER}${about ? `?text=${encodeURIComponent(about)}` : ''}`} target="_blank" rel="noopener noreferrer" className="v2-link">WhatsApp</a>
    </>
  );

  const said = questions.filter((x) => (answers[x.key] ?? '').trim());
  return (
    <form className="v2c-form" onSubmit={submit} noValidate data-conversation>
      <div className="v2c-form-main flex flex-col gap-10">
        {/* The size chosen in the room travels with the piece's name (Adrian, 23 December 15:31). */}
        {talk && part('Arrange a call or contact Adrian directly', null, (
          <>
            {questions.filter((x) => x.key === 'talk' || (x.key === 'when' && answers.talk === 'Arrange a call')).map(field)}
            <p className="font-body text-sm text-v2-paper-muted" data-talk-direct>{INQUIRE_WORDS.direct} {direct}</p>
          </>
        ))}
        {!talk && part(reference && !beside ? (initial?.size ? `${reference.title} · ${initial.size}` : reference.title) : INQUIRE_WORDS.formTitle, null, required.map(field))}
        {showEstimate && part(
          ESTIMATE_WORDS.title,
          null,
          <Estimate onChange={setEst} size={initial?.size} />,
          preview && !LAUNCH_FLAGS.pricingExplorer ? <HonestLabel kind="placeholder" className="!text-v2-paper-muted">Shown on the preview only until the ranges are tuned</HonestLabel> : null,
        )}
        {optional.length > 0 && part(INQUIRE_WORDS.optional, INQUIRE_WORDS.optionalHelp, <div className="grid sm:grid-cols-2 gap-x-6 gap-y-6 [&>[data-choices]]:sm:col-span-2">{optional.map(field)}</div>)}
      </div>

      <aside className="v2c-yours" aria-labelledby="yours-heading" data-said>
        <h3 id="yours-heading" className="v2c-label !text-v2-ink">This is what will be sent</h3>
        <dl className="flex flex-col">
          <div className="v2c-said"><dt>For</dt><dd>{forText.replace(/^For /, '').replace(/^./, (c) => c.toUpperCase())}</dd></div>
          {reference && <div className="v2c-said"><dt>About</dt><dd>{reference.title}{initial?.size ? ` · ${initial.size}` : ''}</dd></div>}
          {said.map((x) => (
            <div key={x.key} className="v2c-said"><dt>{x.prompt}</dt><dd className="whitespace-pre-wrap">{(answers[x.key] ?? '').trim()}</dd></div>
          ))}
          {chose.map((l) => (
            <div key={l} className="v2c-said" data-said-chose><dt>{l.slice(0, l.indexOf(':'))}</dt><dd>{l.slice(l.indexOf(':') + 2)}</dd></div>
          ))}
          {showEstimate && est?.chosen && est.lines.map((l) => (
            <div key={l.label} className="v2c-said"><dt>{l.label}</dt><dd>{l.value}</dd></div>
          ))}
          {showEstimate && est?.chosen && est.range && (
            <div className="v2c-said" data-said-range><dt>{ESTIMATE_WORDS.rangeLabel}</dt><dd className="v2c-said-figure">{est.range}</dd></div>
          )}
          {heldTitles.length > 0 && <div className="v2c-said" data-held-sent><dt>Saved</dt><dd>{heldTitles.join(' · ')}</dd></div>}
        </dl>
        {said.length === 0 && !reference && <p className="font-body text-sm text-v2-ink-muted">It fills in as you write.</p>}
        {heldTitles.length > 0 && <p className="font-body text-sm text-v2-ink-muted">A request is not a reservation. It starts a conversation.</p>}
        <div className="border-t border-v2-line pt-5 mt-1 flex flex-col gap-4">
          <p className="v2c-label !text-v2-ink">{INQUIRE_WORDS.nextTitle}</p>
          <ol className="flex flex-col gap-3" data-expect>
            {EXPECT_STEPS.map((s, i) => (
              <li key={s.label} className="v2c-next" data-now={i === 0 ? '' : undefined}>
                <span className="v2-data text-v2-ink">{s.label}</span>
                <span className="font-body text-sm text-v2-ink-muted">{s.sub}</span>
              </li>
            ))}
          </ol>
        </div>
      </aside>

      <div className="v2c-form-end flex flex-col gap-6">
        {part('Name and email', null, (
          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-6">
            <div className="flex flex-col gap-2">
              <label htmlFor="q-name" className="v2c-label">{INQUIRE_WORDS.nameLabel}</label>
              <input id="q-name" type="text" className="v2c-box" value={answers.name ?? ''} autoComplete="name" aria-invalid={nameMissing || undefined} onChange={(e) => set('name', e.target.value)} />
              {nameMissing && <p className="font-body text-sm text-v2-paper-ink" role="alert">Please enter your name</p>}
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="q-email" className="v2c-label">{INQUIRE_WORDS.emailLabel}</label>
              <input id="q-email" type="email" className="v2c-box" value={answers.email ?? ''} autoComplete="email" aria-invalid={emailMissing || undefined} onChange={(e) => set('email', e.target.value)} />
              {emailMissing && <p className="font-body text-sm text-v2-paper-ink" role="alert">{email ? 'Please enter a valid email' : 'Please enter your email'}</p>}
            </div>
          </div>
        ))}
        {state === 'error' && (
          <p className="font-body text-sm text-v2-paper-ink" role="alert">
            {error} <a href={mailto} className="v2-link">Send via email instead</a>.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="submit" className="v2c-send" disabled={sending}>
            {sending ? 'Sending...' : INQUIRE_WORDS.start}
          </button>
          <p className="font-body text-sm text-v2-paper-muted">
            {INQUIRE_WORDS.direct} {direct}
          </p>
        </div>
      </div>
    </form>
  );
};

export default Conversation;
