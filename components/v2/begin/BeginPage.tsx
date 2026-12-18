import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { LAUNCH_FLAGS } from '../../../launchFlags';
import { searchPlaces } from '../../../lib/astrology/places';
import { useAccount } from '../../../lib/account/useAccount';
import { piecePath, resolvePiece } from '../../../utils/pieceSlug';
import SignInModal from '../../account/SignInModal';
import ArtImage from '../../ArtImage';
import NotFound from '../../NotFound';
import { altFor, displayTitle } from '../workDisplay';
import {
  CODE_LENGTH,
  SHOWS_DEFAULT,
  bind,
  cleanTyped,
  forgetCode,
  keeperPieceId,
  lightNumber,
  mirrorCode,
  parseBirthDate,
  parseBirthTime,
  restoreCode,
  saveGathering,
  saveLinks,
  type BindOutcome,
  type Birth,
  type Shows,
} from './caretakerClient';
import { BEGIN_WORDS, SAMPLE_LIGHT, withLight, withPiece } from './words';

/*
 * Registering a piece in version 2: the existing caretaker journey, brought
 * across step for step in Adrian's locked words (Adrian, 17 December: "don't
 * lose it"; his pick, 18 December: "Yes, on the piece page").
 *
 *   the code (sixteen characters, two rows of eight, from its underside)
 *   -> an account if they have none (the code held across sign-in)
 *   -> the vault opens on "The code is true", or the fork for someone else
 *   -> the four, tap anywhere, nothing asked, no skip
 *   -> the gathering: where it lives, who you are, your links
 *   -> "You are Light N", the real light number
 *
 * It binds through the same endpoints as the existing journey. Until the
 * caretaker switch (LAUNCH_FLAGS.livingLegacy) is on it is a stamped sample:
 * sixteen ones open the vault, anything else is "not true", nothing is sent.
 */

const W = BEGIN_WORDS;
const SAMPLE_CODE = '1'.repeat(CODE_LENGTH);

type Step =
  | 'code' | 'account' | 'verify' | 'true' | 'fork' | 'receiving' | 'written' | 'plate' | 'offline'
  | 'four-0' | 'four-1' | 'four-2' | 'four-3' | 'lives' | 'who1' | 'explain' | 'who2' | 'saving' | 'ignition';

const FOUR: ReadonlyArray<{ head: string; body: string; body2?: string }> = [
  { head: W.four.pullHead, body: W.four.pullBody },
  { head: W.four.gridHead, body: W.four.gridBody },
  { head: W.four.loveHead, body: W.four.loveBody },
  { head: W.four.carriesHead, body: W.four.carriesBody, body2: W.four.carriesBody2 },
];

const LAMPS: ReadonlyArray<{ key: keyof Shows; title: string; note: string }> = [
  { key: 'shareName', title: W.walk.lampName, note: W.walk.lampNameNote },
  { key: 'shareFace', title: W.walk.lampFace, note: W.walk.lampFaceNote },
  { key: 'shareDerivedChart', title: W.walk.lampChart, note: W.walk.lampChartNote },
  { key: 'shareBusiness', title: W.walk.lampWork, note: W.walk.lampWorkNote },
  { key: 'shareMission', title: W.walk.lampMission, note: W.walk.lampMissionNote },
];

const Field: React.FC<{
  label: string; hint: string; value: string; onChange: (v: string) => void; invalid?: boolean; name: string; type?: string;
}> = ({ label, hint, value, onChange, invalid, name, type = 'text' }) => (
  <label className="flex flex-col gap-2 flex-1 min-w-0">
    <span className="v2-data text-v2-ink-muted">{label}</span>
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={hint}
      aria-invalid={invalid || undefined}
      className={`bg-transparent border-b py-2 font-body text-lg text-v2-title outline-none focus:border-v2-title ${invalid ? 'border-v2-title' : 'border-v2-line-strong'}`}
      data-begin-field={name}
    />
    {invalid && <span className="font-body text-sm text-v2-title">{hint}</span>}
  </label>
);

const Press: React.FC<{ onClick?: () => void; disabled?: boolean; children: React.ReactNode; data?: string; type?: 'button' | 'submit' }> = ({ onClick, disabled, children, data, type = 'button' }) => (
  <button type={type} onClick={onClick} disabled={disabled} className="v2-caretaker-action disabled:opacity-50" data-begin-press={data}>{children}</button>
);

const Quiet: React.FC<{ onClick?: () => void; to?: string; children: React.ReactNode; data?: string }> = ({ onClick, to, children, data }) =>
  to
    ? <Link to={to} className="v2-link font-body text-sm" data-begin-quiet={data}>{children}</Link>
    : <button type="button" onClick={onClick} className="v2-link font-body text-sm" data-begin-quiet={data}>{children}</button>;

const BeginPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const art = resolvePiece(FULL_ARCHIVE, id);
  const account = useAccount();
  const live = LAUNCH_FLAGS.livingLegacy;
  const publicCode = params.get('instance') ?? '';

  const [step, setStep] = useState<Step>('code');
  const [typed, setTyped] = useState('');
  const [wrong, setWrong] = useState(false);
  const [binding, setBinding] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [city, setCity] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [place, setPlace] = useState('');
  const [bad, setBad] = useState<Set<string>>(new Set());
  const [site, setSite] = useState('');
  const [social, setSocial] = useState('');
  const [socialOpen, setSocialOpen] = useState(false);
  const [shows, setShows] = useState<Shows>(SHOWS_DEFAULT);
  const [light, setLight] = useState<number | null>(null);
  const [retryTo, setRetryTo] = useState<Step>('code');
  const pieceRef = useRef<string | null>(null);
  const codeInput = useRef<HTMLInputElement>(null);

  useMetaTags({ title: art ? `Registering ${displayTitle(art)}` : 'Registering a piece' });

  const title = art ? displayTitle(art) : '';
  const say = useCallback((line: string) => withPiece(line, title), [title]);

  useEffect(() => {
    if (step === 'code') codeInput.current?.focus();
    window.scrollTo({ top: 0 });
  }, [step]);

  /** A bind outcome to its screen, as wired.tsx bindNow maps them. */
  const land = useCallback((outcome: BindOutcome) => {
    if (outcome.kind !== 'needs_verified_email') forgetCode();
    switch (outcome.kind) {
      case 'bound': setStep('true'); return;
      case 'mismatch': setWrong(true); setTyped(''); setStep('code'); return;
      case 'pending': setStep('receiving'); return;
      case 'not_ready': setStep('plate'); return;
      case 'needs_verified_email': mirrorCode(publicCode, typed); setStep('verify'); return;
      default: setRetryTo('code'); setStep('offline');
    }
  }, [publicCode, typed]);

  const submit = useCallback(async (code: string) => {
    if (binding) return;
    setWrong(false);
    if (!live) {
      // The sample: sixteen ones are true, anything else is not. Nothing is sent.
      if (code === SAMPLE_CODE) setStep('true');
      else { setWrong(true); setTyped(''); }
      return;
    }
    if (!account.isSignedIn) { setStep('account'); return; }
    setBinding(true);
    const outcome = await bind(account.fetchAuthed, publicCode, code);
    setBinding(false);
    land(outcome);
  }, [account, binding, land, live, publicCode]);

  // The sixteenth character completes the code.
  useEffect(() => {
    if (step !== 'code' || typed.length !== CODE_LENGTH) return;
    const t = window.setTimeout(() => { void submit(typed); }, 380);
    return () => window.clearTimeout(t);
  }, [typed, step, submit]);

  // Back from signing in: read the held code once, delete it, and bind.
  useEffect(() => {
    if (!live || !account.isSignedIn) return;
    const held = restoreCode(publicCode);
    if (!held) return;
    setTyped(held);
    setStep('code');
  }, [account.isSignedIn, live, publicCode]);

  const openSignIn = () => {
    mirrorCode(publicCode, typed);
    setSigningIn(true);
  };

  const continueWho1 = () => {
    const any = [date, time, place].some((v) => v.trim());
    if (any) {
      const wrongs = new Set<string>();
      if (!parseBirthDate(date)) wrongs.add('date');
      if (!parseBirthTime(time)) wrongs.add('time');
      if (!place.trim()) wrongs.add('place');
      setBad(wrongs);
      if (wrongs.size) return;
    }
    setBad(new Set());
    setStep('who2');
  };

  const finish = async () => {
    setStep('saving');
    if (!live) { setLight(SAMPLE_LIGHT); setStep('ignition'); return; }
    let birth: Birth | null = null;
    if ([date, time, place].some((v) => v.trim())) {
      const found = await searchPlaces(place.trim(), 1).catch(() => []);
      const d = parseBirthDate(date);
      const t = parseBirthTime(time);
      if (!found[0] || !d || !t) { setBad(new Set(found[0] ? [] : ['place'])); setStep('who1'); return; }
      birth = { date: d, time: t, place: { label: found[0].label, lat: found[0].lat, lng: found[0].lng, tzId: found[0].tzId } };
    }
    const pieceId = pieceRef.current ?? await keeperPieceId(account.fetchAuthed, publicCode);
    pieceRef.current = pieceId;
    if (!pieceId) { setRetryTo('who2'); setStep('offline'); return; }
    const saved = await saveGathering(account.fetchAuthed, { publicCode, keeperPieceId: pieceId, city: city.trim(), birth, shows });
    if (saved.kind === 'failed') { setRetryTo(saved.stage === 'birth' ? 'who1' : saved.stage === 'lives' ? 'lives' : 'who2'); setStep('offline'); return; }
    await saveLinks(account.fetchAuthed, [{ url: site }, { url: social }]);
    // The atlas projects the light a moment after the bind; ask a few times.
    for (let i = 0; i < 4; i += 1) {
      const n = await lightNumber(account.fetchAuthed, publicCode);
      if (n) { setLight(n); break; }
      await new Promise((r) => window.setTimeout(r, 1500));
    }
    setStep('ignition');
  };

  const cells = useMemo(() => typed.padEnd(CODE_LENGTH, ' ').split(''), [typed]);

  if (!art) return <NotFound />;
  const home = piecePath(art);
  const houseLink = `/works/${encodeURIComponent(art.id)}${publicCode ? `?${new URLSearchParams({ instance: publicCode })}` : ''}`;
  const fourIndex = step.startsWith('four-') ? Number(step.slice(5)) : -1;
  const gathering = step === 'lives' || step === 'who1' || step === 'who2' || step === 'explain';

  let panel: React.ReactNode = null;

  if (step === 'code') {
    const filled = typed.trim().length;
    panel = (
      <div className="flex flex-col gap-6" data-begin-step="code">
        <p className="v2-dream-card-label m-0">{title}</p>
        {wrong ? (
          <div className="flex flex-col gap-3" data-begin-wrong>
            <h1 className="font-display text-3xl md:text-4xl text-v2-title">{W.code.wrongHead}</h1>
            <p className="v2-reading text-v2-ink">{W.code.wrongBody}</p>
          </div>
        ) : (
          <p className="v2-reading text-v2-ink">{W.code.help}</p>
        )}
        <label className="relative block cursor-text" data-begin-cells>
          <span className="sr-only">Ownership code</span>
          <input
            ref={codeInput}
            value={typed}
            onChange={(e) => { setWrong(false); setTyped(cleanTyped(e.target.value)); }}
            maxLength={CODE_LENGTH}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="absolute inset-0 opacity-0 w-full h-full cursor-text"
            data-begin-code
          />
          <span className="grid grid-cols-8 gap-1.5 md:gap-2" aria-hidden>
            {cells.map((c, i) => (
              <span key={i} className={`v2-begin-cell ${c.trim() ? 'is-on' : ''} ${i === 8 ? 'col-start-1' : ''}`}>{c.trim() || ''}</span>
            ))}
          </span>
        </label>
        <p className="v2-data text-v2-ink-muted" aria-live="polite" data-begin-readout>
          {binding || filled === CODE_LENGTH ? W.code.stateTrue : filled > 0 ? W.code.stateReading : W.code.stateWaiting} · {filled} / {CODE_LENGTH}
        </p>
        <p className="font-body text-sm text-v2-ink-muted">{W.code.warn}</p>
        <p className="flex flex-wrap gap-x-6 gap-y-2">
          {wrong && <Quiet onClick={() => { setWrong(false); codeInput.current?.focus(); }} data="again">{W.code.tryAgain}</Quiet>}
          {wrong ? <Quiet to="/inquire" data="contact">{W.code.contact}</Quiet> : <Quiet to={home} data="no-code">{W.code.noCode}</Quiet>}
        </p>
      </div>
    );
  } else if (step === 'account') {
    panel = (
      <div className="flex flex-col gap-5" data-begin-step="account">
        <h1 className="font-display text-3xl md:text-4xl text-v2-title">{W.states.accountHead}</h1>
        <p className="v2-reading text-v2-ink">{W.states.accountBody}</p>
        <p className="flex flex-wrap items-center gap-5">
          <Press onClick={openSignIn} data="make">{W.states.accountMake}</Press>
          <Quiet onClick={openSignIn} data="have">{W.states.accountHave}</Quiet>
        </p>
      </div>
    );
  } else if (step === 'verify') {
    panel = (
      <div className="flex flex-col gap-5" data-begin-step="verify">
        <h1 className="font-display text-3xl md:text-4xl text-v2-title">{W.walk.verifyHead}</h1>
        <p className="v2-reading text-v2-ink">{W.walk.verifyBody}</p>
        <p><Press onClick={openSignIn} data="verify">{W.walk.verifyPrimary}</Press></p>
      </div>
    );
  } else if (step === 'true') {
    // The vault opens: the seam parts, the light gathers into the dot, the words rise.
    panel = (
      <div className="flex flex-col gap-6 v2-vault" data-begin-step="true">
        <div className="v2-vault-stage" aria-hidden>
          <span className="v2-vault-panel is-top" />
          <span className="v2-vault-panel is-bottom" />
          <span className="v2-vault-dot" />
        </div>
        <h1 className="font-display text-3xl md:text-4xl text-v2-title v2-vault-rise">{W.threshold.trueHead}</h1>
        <p className="v2-reading text-v2-ink v2-vault-rise">{say(W.threshold.trueBody)}</p>
        <div className="flex flex-wrap items-center justify-between gap-5 v2-vault-rise">
          <Quiet onClick={() => setStep('fork')} data="fork">{W.walk.forkLine}</Quiet>
          <Press onClick={() => setStep('four-0')} data="continue">{W.threshold.trueContinue}</Press>
        </div>
      </div>
    );
  } else if (step === 'fork') {
    panel = (
      <div className="flex flex-col gap-6" data-begin-step="fork">
        <h1 className="font-display text-3xl md:text-4xl text-v2-title">{W.threshold.forkHead}</h1>
        {/* The gift and the passing still live in the caretaker's house; they come across next. */}
        <ul className="flex flex-col border-t border-v2-line">
          {[[W.threshold.forkGift, W.threshold.forkGiftNote], [W.threshold.forkPass, W.threshold.forkPassNote]].map(([h, n]) => (
            <li key={h} className="border-b border-v2-line">
              <a href={houseLink} className="flex flex-col gap-1 py-4 group" data-begin-fork-way>
                <span className="font-body text-lg text-v2-title group-hover:underline">{h}</span>
                <span className="font-body text-sm text-v2-ink-muted">{n}</span>
              </a>
            </li>
          ))}
        </ul>
        <p><Quiet onClick={() => setStep('true')} data="back">{W.threshold.trueContinue}</Quiet></p>
      </div>
    );
  } else if (step === 'receiving' || step === 'written') {
    const r = step === 'receiving';
    panel = (
      <div className="flex flex-col gap-5" data-begin-step={step}>
        <h1 className="font-display text-3xl md:text-4xl text-v2-title">{r ? W.threshold.receivingHead : W.threshold.writtenHead}</h1>
        <p className="v2-reading text-v2-ink">{say(r ? W.threshold.receivingBody : W.threshold.writtenBody)}</p>
        <p>{r ? <Press onClick={() => setStep('written')} data="continue">{W.threshold.trueContinue}</Press> : <Quiet to={home} data="return">{W.threshold.writtenReturn}</Quiet>}</p>
      </div>
    );
  } else if (step === 'plate') {
    panel = (
      <div className="flex flex-col gap-5" data-begin-step="plate">
        <h1 className="font-display text-3xl md:text-4xl text-v2-title">{W.states.plateHead}</h1>
        <p className="v2-reading text-v2-ink">{W.states.plateBody}</p>
        <p><Quiet to="/inquire" data="contact">{W.code.contact}</Quiet></p>
      </div>
    );
  } else if (step === 'offline') {
    panel = (
      <div className="flex flex-col gap-5" data-begin-step="offline">
        <h1 className="font-display text-3xl md:text-4xl text-v2-title">{W.states.offlineHead}</h1>
        <p className="v2-reading text-v2-ink">{W.states.offlineBody}</p>
        <p><Press onClick={() => setStep(retryTo)} data="retry">{W.states.offlineRetry}</Press></p>
      </div>
    );
  } else if (fourIndex >= 0) {
    const f = FOUR[fourIndex];
    const last = fourIndex === FOUR.length - 1;
    const next = () => setStep(last ? 'lives' : (`four-${fourIndex + 1}` as Step));
    // Pure receiving: nothing asked, no skip, a tap anywhere goes on.
    panel = (
      <button type="button" onClick={next} className="v2-begin-four text-left flex flex-col gap-6 w-full min-h-[50vh] justify-center" data-begin-step={`four-${fourIndex}`}>
        <span className="v2-data text-v2-ink-muted">{fourIndex + 1} / {FOUR.length}</span>
        <span className="font-display text-4xl md:text-5xl text-v2-title leading-tight">{f.head}</span>
        <span className="v2-reading text-v2-ink text-xl">{f.body}</span>
        {f.body2 && <span className="v2-reading text-v2-ink text-xl">{f.body2}</span>}
        {last && <span className="self-start v2-caretaker-action">{W.four.carriesBegin}</span>}
      </button>
    );
  } else if (step === 'lives') {
    panel = (
      <form onSubmit={(e) => { e.preventDefault(); if (city.trim()) setStep('who1'); }} className="flex flex-col gap-6" data-begin-step="lives">
        <p className="v2-dream-card-label m-0">{say(W.gathering.eyebrow)}</p>
        <h1 className="font-display text-3xl md:text-4xl text-v2-title">{W.gathering.livesHead}</h1>
        <p className="v2-reading text-v2-ink">{W.gathering.livesBody}</p>
        <Field name="city" label={W.gathering.fieldCity} hint={W.gathering.hintCity} value={city} onChange={setCity} />
        <p className="font-body text-sm text-v2-ink-muted">{W.gathering.livesNote}</p>
        <label className="flex gap-3 items-start cursor-pointer" data-begin-placement>
          <input type="checkbox" checked={shows.shareCity} onChange={(e) => setShows((s) => ({ ...s, shareCity: e.target.checked }))} className="mt-1.5 accent-current" />
          <span className="flex flex-col gap-1">
            <span className="font-body text-v2-title">{W.walk.placementLabel}</span>
            <span className="font-body text-sm text-v2-ink-muted">{W.walk.placementNote}</span>
          </span>
        </label>
        <p><Press type="submit" disabled={!city.trim()} data="continue">{W.gathering.continue}</Press></p>
      </form>
    );
  } else if (step === 'who1') {
    panel = (
      <div className="flex flex-col gap-6" data-begin-step="who1">
        <p className="v2-dream-card-label m-0">{say(W.gathering.eyebrow)}</p>
        <h1 className="font-display text-3xl md:text-4xl text-v2-title">{W.gathering.bornHead}</h1>
        <p className="v2-reading text-v2-ink">{W.gathering.bornBody}</p>
        <p className="font-body text-sm text-v2-ink-muted">{W.walk.birthdayPurpose}</p>
        <div className="flex gap-5">
          <Field name="date" label={W.gathering.fieldDate} hint={W.gathering.hintDate} value={date} onChange={setDate} invalid={bad.has('date')} />
          <Field name="time" label={W.gathering.fieldTime} hint={W.gathering.hintTime} value={time} onChange={setTime} invalid={bad.has('time')} />
        </div>
        <Field name="place" label={W.gathering.fieldPlace} hint={W.gathering.hintPlace} value={place} onChange={setPlace} invalid={bad.has('place')} />
        <p className="font-body text-sm text-v2-ink-muted">{W.gathering.bornNote}</p>
        <p><Quiet onClick={() => setStep('explain')} data="why">{W.gathering.bornWhy}</Quiet></p>
        {/* Identity choices never grant map placement; all off until ticked. */}
        <fieldset className="flex flex-col gap-3 border-t border-v2-line pt-5" data-begin-lamps>
          {LAMPS.map((l) => (
            <label key={l.key} className="flex gap-3 items-start cursor-pointer">
              <input type="checkbox" checked={shows[l.key]} onChange={(e) => setShows((s) => ({ ...s, [l.key]: e.target.checked }))} className="mt-1.5 accent-current" data-begin-lamp={l.key} />
              <span className="flex flex-col gap-0.5">
                <span className="font-body text-v2-title">{l.title}</span>
                <span className="font-body text-sm text-v2-ink-muted">{l.note}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <p className="flex flex-wrap items-center justify-between gap-5">
          <Quiet onClick={() => setStep('explain')} data="skip">{W.gathering.skip}</Quiet>
          <Press onClick={continueWho1} data="continue">{W.gathering.continue}</Press>
        </p>
      </div>
    );
  } else if (step === 'explain') {
    panel = (
      <div className="flex flex-col gap-5 v2-kraft p-6 md:p-8" data-begin-step="explain">
        <h1 className="font-display text-3xl text-v2-title">{W.gathering.explainHead}</h1>
        <p className="v2-reading text-v2-ink">{W.gathering.explainBody}</p>
        <p className="flex flex-wrap items-center justify-between gap-5">
          <Quiet onClick={() => { setDate(''); setTime(''); setPlace(''); setBad(new Set()); setStep('who2'); }} data="skip-anyway">{W.gathering.explainSkip}</Quiet>
          <Press onClick={() => setStep('who1')} data="add">{W.gathering.explainAdd}</Press>
        </p>
      </div>
    );
  } else if (step === 'who2') {
    panel = (
      <div className="flex flex-col gap-6" data-begin-step="who2">
        <p className="v2-dream-card-label m-0">{say(W.gathering.eyebrow)}</p>
        <h1 className="font-display text-3xl md:text-4xl text-v2-title">{W.gathering.linksHead}</h1>
        <p className="v2-reading text-v2-ink">{W.gathering.linksBody}</p>
        <Field name="site" label={W.gathering.fieldSite} hint={W.gathering.hintSite} value={site} onChange={setSite} />
        {socialOpen ? (
          <Field name="social" label={W.gathering.linksAdd} hint={W.gathering.linksAddNote} value={social} onChange={setSocial} />
        ) : (
          <button type="button" onClick={() => setSocialOpen(true)} className="self-start flex flex-col gap-1 text-left" data-begin-add-social>
            <span className="font-body text-v2-title underline underline-offset-4">{W.gathering.linksAdd}</span>
            <span className="font-body text-sm text-v2-ink-muted">{W.gathering.linksAddNote}</span>
          </button>
        )}
        <p className="font-body text-sm text-v2-ink-muted">{W.gathering.required}</p>
        <p><Press onClick={() => { void finish(); }} data="continue">{W.gathering.continue}</Press></p>
      </div>
    );
  } else if (step === 'saving') {
    panel = <div className="v2-vault-stage" aria-label="Placing its light" data-begin-step="saving"><span className="v2-vault-dot is-waiting" /></div>;
  } else if (step === 'ignition') {
    const n = light ?? null;
    panel = (
      <div className="flex flex-col gap-6" data-begin-step="ignition">
        <div className="v2-vault-stage" aria-hidden><span className="v2-vault-dot is-lit" /></div>
        {n !== null && <h1 className="font-display text-4xl md:text-5xl text-v2-title v2-vault-rise" data-begin-light={n}>{withLight(W.ignition.head, n)}</h1>}
        <p className="v2-reading text-v2-ink v2-vault-rise">{say(W.ignition.body)}</p>
        <p className="v2-vault-rise"><Link to={home} className="v2-caretaker-action" data-begin-press="open">{W.ignition.pill}</Link></p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-5 md:px-8 pt-8 pb-24 grid gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-16" data-v2="begin" data-begin-mode={live ? 'live' : 'sample'}>
      {/* The piece stays in view the whole way. */}
      <figure className="lg:sticky lg:top-24 self-start flex lg:flex-col gap-4 items-center lg:items-stretch">
        <div className={`w-24 sm:w-36 lg:w-full shrink-0 bg-v2-raised [&>div]:h-full ${step === 'ignition' ? 'v2-begin-art-lit' : ''}`}>
          {art.coverImage && <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="product" className="w-full h-auto object-contain" />}
        </div>
        <figcaption className="flex flex-col gap-1 min-w-0">
          <span className="font-display text-xl text-v2-title">{title}</span>
          {!live && <span className="v2-sample-stamp self-start" data-sample-stamp>Sample</span>}
        </figcaption>
      </figure>

      <section className={`flex flex-col max-w-2xl ${gathering ? '' : 'lg:pt-6'}`} aria-live="polite">
        {panel}
      </section>

      {signingIn && <SignInModal onClose={() => setSigningIn(false)} onSignedIn={() => setSigningIn(false)} />}
    </div>
  );
};

export default BeginPage;
