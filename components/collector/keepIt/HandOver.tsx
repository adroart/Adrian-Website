import React, { useEffect, useRef, useState } from 'react';
import { closeHandOver, getKeeperPieceStatus, openHandOver } from '../api';
import { PrivateWords } from '../PrivateWords';
import { KEEP } from './copy';
import { KeepScreen, Quiet, Tonal } from './ui';

/**
 * Passing it on (canon G74): the keeper says yes on their own phone, then the
 * other person scans the underside on theirs and it is done. Apart, there is
 * nothing to do here: they scan it when it reaches them, and the piece asks.
 */
export const HandOver: React.FC<{
  publicCode: string;
  title: string;
  onLeave: () => void;
  /** the piece has a new keeper */
  onGone: () => void;
}> = ({ publicCode, title, onLeave, onGone }) => {
  const [closesAt, setClosesAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const gone = useRef(onGone);
  gone.current = onGone;

  const begin = async () => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const outcome = await openHandOver(publicCode);
      if (outcome.ok) setClosesAt(outcome.data.closesAt);
      else setNotice(KEEP.unreachable);
    } catch {
      setNotice(KEEP.unreachable);
    }
    setBusy(false);
  };

  const stop = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if ((await closeHandOver(publicCode)).ok) return onLeave();
    } catch { /* the same line below: until it is closed, it is still open */ }
    setBusy(false);
    setNotice(KEEP.unreachable);
  };

  useEffect(() => {
    if (!closesAt) return;
    let over = false;
    const look = async () => {
      if (Date.now() >= Date.parse(closesAt)) {
        setClosesAt(null);
        setNotice(KEEP.handClosed);
        return;
      }
      try {
        const piece = await getKeeperPieceStatus(publicCode);
        if (!over && piece.ok && piece.data.kept && !piece.data.byYou) gone.current();
      } catch { /* looked again in a moment */ }
    };
    const timer = window.setInterval(() => void look(), 4000);
    return () => { over = true; window.clearInterval(timer); };
  }, [closesAt, publicCode]);

  if (closesAt) {
    return (
      <KeepScreen head={KEEP.handNowHead} body={KEEP.handNowBody(title)} notice={notice}
        foot={<Quiet busy={busy} onClick={() => void stop()}>{KEEP.handStop}</Quiet>} />
    );
  }
  return (
    <KeepScreen head={KEEP.handHead} body={KEEP.handBody} body2={KEEP.handApart} notice={notice}
      foot={<>
        <Tonal busy={busy} onClick={() => void begin()}>{KEEP.handPill}</Tonal>
        <Quiet busy={busy} onClick={onLeave}>{KEEP.notNow}</Quiet>
      </>}>
      <PrivateWords publicCode={publicCode} />
    </KeepScreen>
  );
};
