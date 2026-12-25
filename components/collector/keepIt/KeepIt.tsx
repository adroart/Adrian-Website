import React, { useCallback, useEffect, useRef, useState } from 'react';
import { authClient, verifySignInCode } from '../../../lib/account/authClient';
import { withMount } from '../../../utils/v2/mount';
import { bindKeeper, sealGiftWords, setKeeperDisplayLocation, type StewardBindOutcome } from '../api';
import { COPY } from '../copy';
import { Note } from '../ui';
import { KEEP } from './copy';
import { sendSixNumbers } from './sixNumbers';
import { Box, Door, KeepScreen, Quiet, Tonal } from './ui';

/**
 * Keep it: three answers and six numbers (canon G72). The code is already
 * known to be true when this opens; nothing is bound until the email is proved.
 *
 * Signing in changes who the journey belongs to, which remounts everything
 * under it, so what was typed lives in `draft`, held above that boundary.
 */
export type KeepDraft = {
  code: string;
  /** someone keeps this piece already: the same scan asks them instead */
  kept: boolean;
  /** its keeper is handing it over at this moment, so it is theirs to light */
  handed: boolean;
  name: string;
  email: string;
  city: string;
  stage: 'who' | 'number' | 'gift' | 'sealed' | 'lighting';
  busy: boolean;
};

export const newKeepDraft = (code: string, { kept, handed = false }: { kept: boolean; handed?: boolean }): KeepDraft =>
  ({ code, kept: kept && !handed, handed, name: '', email: '', city: '', stage: 'who', busy: false });

const EMAIL = /^\S+@\S+\.\S{2,}$/;

/** An account made earlier may have no name yet. Never replaces one it has. */
export async function nameIfMissing(name: string) {
  if (!name) return;
  const session = await authClient.getSession();
  if (session.data?.user && !session.data.user.name) await authClient.updateUser({ name });
}

export const KeepIt: React.FC<{
  publicCode: string;
  title: string;
  draft: KeepDraft;
  signedIn: boolean;
  /** the registry's answer to the claim, once the city is kept too */
  onAnswer: (outcome: StewardBindOutcome) => void;
  onLeave: () => void;
}> = ({ publicCode, title, draft, signedIn, onAnswer, onLeave }) => {
  const [, redraw] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const change = useCallback((next: Partial<KeepDraft>) => {
    Object.assign(draft, next);
    setNotice(null);
    redraw(count => count + 1);
  }, [draft]);
  const [number, setNumber] = useState('');
  const [words, setWords] = useState('');
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const { stage, busy } = draft;
  const move = (stage: KeepDraft['stage']) => change({ stage });

  const light = useCallback(async () => {
    change({ busy: true });
    try {
      await fetch('/api/auth/sync-user', { method: 'POST', credentials: 'same-origin' });
      const outcome = await bindKeeper({ publicCode, ownershipCode: draft.code });
      if (outcome.kind === 'bound' && !draft.kept) {
        // Soft: the piece is theirs either way, and both can be set from its page.
        await Promise.allSettled([
          draft.city ? setKeeperDisplayLocation(publicCode, draft.city) : null,
          nameIfMissing(draft.name),
        ]);
      }
      if (mounted.current) onAnswer(outcome);
    } catch {
      if (mounted.current) setNotice(KEEP.unreachable);
    } finally {
      draft.busy = false;
      if (mounted.current) redraw(count => count + 1);
    }
  }, [change, draft, onAnswer, publicCode]);

  // Signed in, whether just now or before: the claim runs by itself, once.
  const started = useRef(false);
  useEffect(() => {
    if (stage !== 'lighting' || !signedIn || started.current) return;
    started.current = true;
    void light();
  }, [stage, signedIn, light]);

  const send = async (): Promise<boolean> => {
    change({ busy: true });
    const problem = await sendSixNumbers(draft.email.trim());
    change({ busy: false });
    setNotice(problem);
    return !problem;
  };

  const submitWho = async () => {
    if (busy) return;
    const needed = [...(signedIn ? [] : [draft.name, draft.email]), ...(draft.kept ? [] : [draft.city])];
    if (needed.some(value => !value.trim())) return setNotice(KEEP.missing);
    if (signedIn) return move('lighting');
    if (!EMAIL.test(draft.email.trim())) return setNotice(KEEP.badEmail);
    if (await send()) { setNumber(''); move('number'); }
  };

  const submitNumber = async (value: string) => {
    if (busy || value.length !== 6) return;
    change({ busy: true });
    try {
      const result = await verifySignInCode(draft.email.trim(), value, draft.name.trim());
      if (result.error) {
        setNumber('');
        change({ busy: false });
        return setNotice(KEEP.wrongNumber);
      }
      change({ busy: false, stage: 'lighting' });
    } catch {
      change({ busy: false });
      setNotice(KEEP.unreachable);
    }
  };

  const sealWords = async () => {
    if (busy || !words.trim()) return;
    change({ busy: true });
    try {
      const outcome = await sealGiftWords(publicCode, draft.code, words);
      change({ busy: false });
      if (outcome.ok) return move('sealed');
      setNotice(outcome.status === 400 ? KEEP.giftRefused : outcome.status === 429 ? KEEP.tooMany : KEEP.unreachable);
    } catch {
      change({ busy: false });
      setNotice(KEEP.unreachable);
    }
  };

  if (stage === 'number') {
    return (
      <KeepScreen head={KEEP.numberHead} body={KEEP.numberBody(draft.email.trim())} notice={notice}
        onSubmit={() => void submitNumber(number)}
        foot={<>
          <Tonal busy={busy}>{draft.kept ? KEEP.ask : KEEP.light}</Tonal>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: 14 }}>
            <Quiet busy={busy} onClick={() => void send().then(sent => { if (sent) setNotice(KEEP.sentAgain); })}>{KEEP.again}</Quiet>
            <Quiet busy={busy} onClick={() => move('who')}>{KEEP.otherEmail}</Quiet>
            {draft.kept && <Quiet onClick={() => window.location.assign(withMount('/keep'))}>{KEEP.lost}</Quiet>}
          </div>
        </>}>
        <Box label={KEEP.number} value={number} inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus
          onChange={value => {
            const digits = value.replace(/\D/g, '').slice(0, 6);
            setNumber(digits);
            void submitNumber(digits);
          }} />
      </KeepScreen>
    );
  }

  if (stage === 'gift') {
    return (
      <KeepScreen head={KEEP.giftHead} body={KEEP.giftBody} notice={notice} onSubmit={() => void sealWords()}
        foot={<>
          <Tonal busy={busy}>{KEEP.giftSeal}</Tonal>
          <Quiet busy={busy} onClick={() => move('who')}>{KEEP.notNow}</Quiet>
        </>}>
        <Box label={KEEP.giftField} value={words} onChange={setWords} rows={7} maxLength={2000} />
      </KeepScreen>
    );
  }

  if (stage === 'sealed') {
    return <KeepScreen head={KEEP.sealedHead} body={KEEP.sealedBody} foot={<Tonal onClick={onLeave}>{KEEP.toPiece}</Tonal>} />;
  }

  if (stage === 'lighting') {
    return (
      <KeepScreen head={draft.kept ? KEEP.asking : KEEP.lighting} notice={notice}
        foot={notice && <>
          <Tonal onClick={() => void light()}>{COPY.code.tryAgain}</Tonal>
          <Quiet onClick={onLeave}>{KEEP.notNow}</Quiet>
        </>} />
    );
  }

  return (
    <KeepScreen
      head={draft.kept ? COPY.threshold.receivingHead : COPY.threshold.trueHead}
      body={draft.kept ? COPY.threshold.receivingBody.split('Earth’s Breath').join(title) : draft.handed ? KEEP.handedBody(title) : undefined}
      notice={notice}
      onSubmit={() => void submitWho()}
      foot={<>
        <Tonal busy={busy}>{draft.kept ? KEEP.ask : KEEP.light}</Tonal>
        {(draft.kept || draft.handed) && <Quiet busy={busy} onClick={onLeave}>{KEEP.notNow}</Quiet>}
      </>}
    >
      {/* first, before any box: a giver who fills these in becomes the keeper */}
      {!draft.kept && !draft.handed && <Door note={KEEP.giftHead} busy={busy} onClick={() => move('gift')}>{KEEP.gift}</Door>}
      {!signedIn && <>
        <Box label={KEEP.name} name="name" autoComplete="name" maxLength={80} value={draft.name} onChange={name => change({ name })} />
        <Box label={KEEP.email} name="email" type="email" inputMode="email" autoComplete="email" maxLength={254} value={draft.email} onChange={email => change({ email })} />
      </>}
      {!draft.kept && <Box label={KEEP.city} name="city" autoComplete="address-level2" maxLength={120} value={draft.city} onChange={city => change({ city })} />}
      <Note>{draft.kept ? KEEP.mine : KEEP.hidden}</Note>
    </KeepScreen>
  );
};
