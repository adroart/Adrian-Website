import React, { useCallback, useEffect, useState } from 'react';
import { verifySignInCode } from '../../../lib/account/authClient';
import { useAccount } from '../../../lib/account/useAccount';
import { withMount } from '../../../utils/v2/mount';
import { acceptPieceInvitation, readPieceInvitation, type PieceInvitationView } from '../api';
import { COPY } from '../copy';
import { Note } from '../ui';
import { KEEP } from './copy';
import { nameIfMissing } from './KeepIt';
import { sendSixNumbers } from './sixNumbers';
import { Box, KeepScreen, Quiet, Tonal } from './ui';

/**
 * What the link in an invitation opens (canon G71): who asks, for which piece,
 * and one yes. Six numbers to the invited address make the account; someone
 * already signed in with that address only says yes.
 */
type Stage = 'reading' | 'ask' | 'number' | 'joining' | 'joined' | 'over' | 'unreachable';

export const JoinPiece: React.FC<{ token: string }> = ({ token }) => {
  const account = useAccount();
  const [stage, setStage] = useState<Stage>('reading');
  const [asked, setAsked] = useState<PieceInvitationView | null>(null);
  const [name, setName] = useState('');
  const [number, setNumber] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const look = useCallback(async () => {
    setStage('reading');
    try {
      const outcome = await readPieceInvitation(token);
      if (outcome.ok) setAsked(outcome.data);
      setStage(outcome.ok ? 'ask' : outcome.status === 404 ? 'over' : 'unreachable');
    } catch { setStage('unreachable'); }
  }, [token]);
  useEffect(() => { void look(); }, [look]);

  if (stage === 'over') return <KeepScreen head={KEEP.overHead} body={KEEP.joinOver} />;
  if (stage === 'unreachable') return <KeepScreen head={KEEP.unreachable} foot={<Tonal onClick={() => void look()}>{KEEP.go}</Tonal>} />;
  if (!asked || !account.isLoaded) return <KeepScreen head="" />;

  const second = asked.role === 'second';
  const from = asked.from || KEEP.someone;
  const signedIn = account.isSignedIn && account.email?.trim().toLowerCase() === asked.email;

  const run = async (act: () => Promise<string | null>) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try { setNotice(await act()); } catch { setNotice(KEEP.unreachable); }
    setBusy(false);
  };

  const accept = async (): Promise<string | null> => {
    setStage('joining');
    await fetch('/api/auth/sync-user', { method: 'POST', credentials: 'same-origin' });
    const outcome = await acceptPieceInvitation(token);
    if (outcome.ok) {
      await nameIfMissing(name.trim()).catch(() => { /* the name can wait */ });
      setStage('joined');
      return null;
    }
    const error = 'error' in outcome ? outcome.error : '';
    setStage(outcome.status === 404 ? 'over' : 'ask');
    return error === 'asking_for_it' ? KEEP.joinAsking : error === 'second_exists' ? KEEP.secondExists : KEEP.unreachable;
  };

  const send = async (): Promise<string | null> => {
    const problem = await sendSixNumbers(asked.email);
    if (problem) return problem;
    setNumber('');
    setStage('number');
    return null;
  };

  const sayYes = () => run(async () => {
    if (signedIn) return accept();
    return name.trim() ? send() : KEEP.missing;
  });

  const submitNumber = (value: string) => {
    if (value.length !== 6) return;
    void run(async () => {
      if ((await verifySignInCode(asked.email, value, name.trim())).error) {
        setNumber('');
        return KEEP.wrongNumber;
      }
      return accept();
    });
  };

  if (stage === 'joined') {
    return (
      <KeepScreen head={(second ? KEEP.joinedSecond : KEEP.joinedFamily)(asked.title)} body={second ? KEEP.joinedSecondBody : KEEP.joinedFamilyBody}
        foot={<Tonal onClick={() => window.location.assign(withMount(
          `/works/${encodeURIComponent(asked.artworkId)}?instance=${encodeURIComponent(asked.publicCode)}`,
        ))}>{KEEP.openPiece}</Tonal>} />
    );
  }
  if (stage === 'number') {
    return (
      <KeepScreen head={KEEP.numberHead} body={KEEP.numberBody(asked.email)} notice={notice} onSubmit={() => submitNumber(number)}
        foot={<>
          <Tonal busy={busy}>{COPY.people.joinWhoPill}</Tonal>
          <Quiet busy={busy} onClick={() => void run(async () => (await send()) ?? KEEP.sentAgain)}>{KEEP.again}</Quiet>
        </>}>
        <Box label={KEEP.number} value={number} inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus
          onChange={value => {
            const digits = value.replace(/\D/g, '').slice(0, 6);
            setNumber(digits);
            submitNumber(digits);
          }} />
      </KeepScreen>
    );
  }
  return (
    <KeepScreen
      head={second ? KEEP.joinSecondHead : COPY.people.joinLetterHead}
      body={(second ? KEEP.joinSecondBody : KEEP.joinFamilyBody)(from, asked.title)}
      body2={second ? KEEP.joinSecondNote : KEEP.joinFamilyNote}
      notice={notice}
      onSubmit={() => void sayYes()}
      foot={<Tonal busy={busy || stage === 'joining'}>{signedIn ? COPY.people.joinWhoPill : KEEP.joinYes}</Tonal>}
    >
      {!signedIn && <>
        <Box label={KEEP.name} name="name" autoComplete="name" maxLength={80} value={name} onChange={value => { setName(value); setNotice(null); }} />
        <Note>{KEEP.joinNumbers(asked.email)}</Note>
      </>}
    </KeepScreen>
  );
};
