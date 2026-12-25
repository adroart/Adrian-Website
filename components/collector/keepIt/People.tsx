import React, { useState } from 'react';
import {
  askOntoPiece, stepBackFromPiece, takeOffPiece, type ApiOutcome, type PieceRole,
} from '../api';
import { COPY } from '../copy';
import type { FamilyPerson } from '../live';
import { C, F } from '../tokens';
import { Eyebrow, Flag, Note } from '../ui';
import { KEEP } from './copy';
import { Box, KeepScreen, Quiet, Tonal } from './ui';

/**
 * Who is on a piece (canon G71): asking someone on, one person's own
 * screen, and stepping back. For the main keeper, except the last.
 */
const REFUSED: Record<string, string> = {
  invalid_email: KEEP.badEmail,
  own_email: KEEP.ownEmail,
  already_on_it: KEEP.alreadyOn,
  second_exists: KEEP.secondExists,
  too_many: KEEP.tooMany,
  not_sent: KEEP.letterNotSent,
};

/** One press at a time, and the reason in words when it did not land. */
function usePress() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const press = async (act: () => Promise<ApiOutcome<unknown>>, done: () => void) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const outcome = await act();
      if (outcome.ok) done();
      else setNotice(('error' in outcome && REFUSED[outcome.error ?? '']) || KEEP.unreachable);
    } catch {
      setNotice(KEEP.unreachable);
    }
    setBusy(false);
  };
  return { busy, notice, press, hush: () => setNotice(null) };
}

const Sent: React.FC<{ email: string; onDone: () => void }> = ({ email, onDone }) => (
  <KeepScreen head={COPY.people.sentHead} body={KEEP.askedBody(email)} foot={<Tonal onClick={onDone}>{KEEP.go}</Tonal>} />
);

const Choice: React.FC<{ name: string; note: string; chosen: boolean; onChoose: () => void }> = ({ name, note, chosen, onChoose }) => (
  <label style={{
    display: 'flex', gap: 13, alignItems: 'flex-start', padding: '14px 15px', borderRadius: 10, cursor: 'pointer',
    border: `1px solid ${chosen ? C.brass : C.hairStrong}`,
    background: 'color-mix(in srgb, black 20%, transparent)',
  }}>
    <input type="radio" name="role" checked={chosen} onChange={onChoose} style={{ margin: '4px 0 0', accentColor: C.brass, flex: 'none' }} />
    <span>
      <span style={{ display: 'block', fontFamily: F.body, fontSize: 'var(--text-body)', color: C.ink }}><Flag text={name} /></span>
      <span style={{ display: 'block', paddingTop: 3, fontFamily: F.body, fontSize: 'var(--text-meta)', lineHeight: 1.5, color: C.inkBody }}><Flag text={note} /></span>
    </span>
  </label>
);

/** One address, and what they will be. The second keeper is offered only while there is none. */
export const AskSomeone: React.FC<{ publicCode: string; secondFree: boolean; onDone: () => void }> = ({ publicCode, secondFree, onDone }) => {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<PieceRole>('family');
  const [sent, setSent] = useState(false);
  const { busy, notice, press, hush } = usePress();

  if (sent) return <Sent email={email.trim()} onDone={onDone} />;
  return (
    <KeepScreen head={COPY.people.inviteHead} notice={notice}
      onSubmit={() => void press(() => askOntoPiece(publicCode, email, role), () => setSent(true))}
      foot={<>
        <Tonal busy={busy}>{KEEP.askSend}</Tonal>
        <Quiet busy={busy} onClick={onDone}>{KEEP.notNow}</Quiet>
      </>}>
      <Box label={KEEP.theirEmail} type="email" inputMode="email" autoComplete="off" maxLength={254} value={email} onChange={value => { setEmail(value); hush(); }} />
      {secondFree ? (
        <fieldset style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
          <legend style={{ padding: '0 0 8px' }}><Eyebrow size={10.5}><Flag text={KEEP.asWhat} /></Eyebrow></legend>
          <div style={{ display: 'grid', gap: 10 }}>
            <Choice name={KEEP.asFamily} note={KEEP.asFamilyNote} chosen={role === 'family'} onChoose={() => setRole('family')} />
            <Choice name={KEEP.asSecond} note={KEEP.asSecondNote} chosen={role === 'second'} onChoose={() => setRole('second')} />
          </div>
        </fieldset>
      ) : <Note>{KEEP.asFamilyNote}</Note>}
    </KeepScreen>
  );
};

/** One person, or one letter still waiting. */
export const OnePerson: React.FC<{ publicCode: string; person: FamilyPerson; secondFree: boolean; onDone: () => void }> = ({
  publicCode, person, secondFree, onDone,
}) => {
  const [sure, setSure] = useState(false);
  const [sent, setSent] = useState(false);
  const { busy, notice, press } = usePress();
  const second = person.role === 'second';
  const line = second ? KEEP.secondLine : KEEP.familyLine;

  if (sent) return <Sent email={person.email} onDone={onDone} />;
  if (person.kind === 'invited') {
    return (
      <KeepScreen head={KEEP.waiting} body={person.email} notice={notice}
        body2={person.expiresAt && KEEP.waitsUntil(new Date(person.expiresAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }))}
        foot={<>
          <Tonal busy={busy} onClick={() => void press(() => askOntoPiece(publicCode, person.email, person.role ?? 'family'), () => setSent(true))}>{KEEP.writeAgain}</Tonal>
          <Quiet busy={busy} onClick={() => void press(() => takeOffPiece(publicCode, person.invitationId), onDone)}>{KEEP.takeBack}</Quiet>
          <Quiet busy={busy} onClick={onDone}>{KEEP.backToPeople}</Quiet>
        </>} />
    );
  }
  return (
    <KeepScreen head={person.name || person.email} body={person.name ? person.email : undefined} body2={sure ? KEEP.takeOffNote : line} notice={notice}
      foot={sure ? <>
        <Tonal busy={busy} onClick={() => void press(() => takeOffPiece(publicCode, person.accessId), onDone)}>{KEEP.takeOffSure}</Tonal>
        <Quiet busy={busy} onClick={() => setSure(false)}>{KEEP.notNow}</Quiet>
      </> : <>
        <Tonal onClick={onDone}>{KEEP.backToPeople}</Tonal>
        {!second && secondFree && (
          <Quiet busy={busy} onClick={() => void press(() => askOntoPiece(publicCode, person.email, 'second'), () => setSent(true))}>{KEEP.makeSecond}</Quiet>
        )}
        <Quiet busy={busy} onClick={() => setSure(true)}>{KEEP.takeOff}</Quiet>
      </>} />
  );
};

/** The second keeper leaves by themselves. */
export const StepBack: React.FC<{ publicCode: string; title: string; onDone: () => void; onLeave: () => void }> = ({
  publicCode, title, onDone, onLeave,
}) => {
  const { busy, notice, press } = usePress();
  return (
    <KeepScreen head={KEEP.stepBackHead} body={KEEP.stepBackBody(title)} notice={notice}
      foot={<>
        <Tonal busy={busy} onClick={() => void press(() => stepBackFromPiece(publicCode), onDone)}>{KEEP.stepBackSure}</Tonal>
        <Quiet busy={busy} onClick={onLeave}>{KEEP.notNow}</Quiet>
      </>} />
  );
};
