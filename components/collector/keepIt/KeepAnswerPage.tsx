import React, { useEffect, useState } from 'react';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { answerBackupLink, readBackupLink, recoverByBackupEmail, type BackupLinkView } from '../api';
import { COPY } from '../copy';
import { CollectorStyles } from '../styles';
import { C } from '../tokens';
import { heldAnswer, heldJoin } from './arrival';
import { KEEP } from './copy';
import { JoinPiece } from './JoinPiece';
import { Box, KeepScreen, Tonal } from './ui';

/**
 * /keep: what a link in one of our letters opens, and the way back in for a
 * keeper who lost their main email. A letter about a claim has two answers. An invitation's link opens JoinPiece. The inbox is the proof, so nobody signs in.
 * Opening it changes nothing; the button does.
 */
type View =
  | { kind: 'reading' | 'over' | 'lost' | 'lost-sent' | 'unreachable' }
  | { kind: 'ask'; link: BackupLinkView }
  | { kind: 'done'; link: BackupLinkView; answer: true | 'yes' | 'no' };

const KeepAnswerPage: React.FC = () => {
  const [joining] = useState(heldJoin);
  useMetaTags({ title: joining ? COPY.people.joinLetterHead : KEEP.lostHead });
  const [token] = useState(heldAnswer);
  const [view, setView] = useState<View>({ kind: token ? 'reading' : 'lost' });
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!token) return;
    let current = true;
    readBackupLink(token)
      .then(outcome => {
        if (!current) return;
        setView(outcome.ok ? { kind: 'ask', link: outcome.data } : { kind: outcome.status === 404 ? 'over' : 'unreachable' });
      })
      .catch(() => { if (current) setView({ kind: 'unreachable' }); });
    return () => { current = false; };
  }, [token, attempt]);

  const run = async (act: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try { await act(); } catch { setNotice(KEEP.unreachable); }
    setBusy(false);
  };

  const answer = (link: BackupLinkView, says: true | 'yes' | 'no' = true) => run(async () => {
    const outcome = await answerBackupLink(token!, says);
    if (outcome.ok) setView({ kind: 'done', link, answer: says });
    else if (outcome.status === 404) setView({ kind: 'over' });
    else setNotice('error' in outcome && outcome.error === 'email_in_use' ? KEEP.inUse : KEEP.unreachable);
  });

  const writeToBackup = () => run(async () => {
    const outcome = await recoverByBackupEmail(email);
    if (outcome.ok) setView({ kind: 'lost-sent' });
    else setNotice(outcome.status === 400 ? KEEP.badEmail : outcome.status === 429 ? KEEP.tooMany : KEEP.unreachable);
  });

  let screen: React.ReactNode;
  if (view.kind === 'ask' && (view.link.purpose === 'claim' || view.link.purpose === 'settle')) {
    const { link } = view;
    const theirs = link.purpose === 'claim';
    screen = (
      <KeepScreen
        head={(theirs ? KEEP.claimHead : KEEP.settleHead)(link.title ?? '')}
        body={theirs ? KEEP.claimBody : KEEP.settleBody}
        body2={theirs ? KEEP.claimWords : undefined}
        notice={notice ?? (theirs ? KEEP.claimNote : null)}
        foot={<>
          <Tonal busy={busy} onClick={() => void answer(link, 'yes')}>{theirs ? KEEP.claimYes : KEEP.settleYes}</Tonal>
          <Tonal busy={busy} onClick={() => void answer(link, 'no')}>{theirs ? KEEP.refusePill : KEEP.settleNo}</Tonal>
        </>} />
    );
  } else if (view.kind === 'ask') {
    const words = {
      confirm: [KEEP.confirmHead, KEEP.confirmBody, KEEP.confirmPill],
      refuse: [KEEP.refuseHead(view.link.title ?? ''), KEEP.refuseBody, KEEP.refusePill],
      recover: [KEEP.recoverHead, KEEP.recoverBody, KEEP.recoverPill],
    }[view.link.purpose as 'confirm' | 'refuse' | 'recover'];
    screen = (
      <KeepScreen head={words[0]} body={words[1]} notice={notice ?? (view.link.purpose === 'refuse' ? KEEP.refuseNote : null)}
        foot={<Tonal busy={busy} onClick={() => void answer(view.link)}>{words[2]}</Tonal>} />
    );
  } else if (view.kind === 'done') {
    const words = {
      confirm: [KEEP.confirmedHead, KEEP.confirmedBody],
      refuse: [KEEP.refusedHead, KEEP.refusedBody],
      recover: [KEEP.recoveredHead, KEEP.recoveredBody],
      claim: view.answer === 'yes' ? [KEEP.claimGoneHead, KEEP.claimGoneBody] : [KEEP.refusedHead, KEEP.toldThem],
      settle: view.answer === 'yes' ? [KEEP.settledHead, KEEP.claimGoneBody] : [KEEP.settleNo, KEEP.settledNoBody],
    }[view.link.purpose];
    screen = <KeepScreen head={words[0]} body={words[1]} />;
  } else if (view.kind === 'lost') {
    screen = (
      <KeepScreen head={KEEP.lostHead} body={KEEP.lostBody} notice={notice} onSubmit={() => void writeToBackup()}
        foot={<Tonal busy={busy}>{KEEP.lostPill}</Tonal>}>
        <Box label={KEEP.backupField} type="email" inputMode="email" autoComplete="email" maxLength={254} value={email} onChange={setEmail} />
      </KeepScreen>
    );
  } else if (view.kind === 'lost-sent') {
    screen = <KeepScreen head={KEEP.lostSentHead} body={KEEP.lostSentBody} />;
  } else if (view.kind === 'over') {
    screen = <KeepScreen head={KEEP.overHead} body={KEEP.overBody} />;
  } else if (view.kind === 'unreachable') {
    screen = (
      <KeepScreen head={KEEP.unreachable}
        foot={<Tonal onClick={() => { setView({ kind: 'reading' }); setAttempt(count => count + 1); }}>{KEEP.go}</Tonal>} />
    );
  } else {
    screen = <KeepScreen head="" />;
  }

  return (
    <div className="collector-root" data-marks="0" style={{ background: C.void, paddingTop: 'var(--nav-height)' }}>
      <CollectorStyles />
      <div style={{ position: 'relative', maxWidth: 430, height: '100dvh', margin: '0 auto', background: C.ground, overflow: 'hidden' }}>
        {joining ? <JoinPiece token={joining} /> : screen}
      </div>
    </div>
  );
};

export default KeepAnswerPage;
