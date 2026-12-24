import React, { useState } from 'react';
import { setKeeperBackupEmail } from '../api';
import { KEEP } from './copy';
import { Box, KeepScreen, Quiet, Tonal } from './ui';

/** The backup email's own screen: after the light, and from the piece's page. */
export const BackupEmail: React.FC<{ title: string; onDone: () => void }> = ({ title, onDone }) => {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const protect = async () => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const outcome = await setKeeperBackupEmail(email);
      if (!outcome.ok) {
        const error = 'error' in outcome ? outcome.error : '';
        setNotice(error === 'same_as_main' ? KEEP.backupSame
          : error === 'invalid_email' ? KEEP.badEmail
            : outcome.status === 429 ? KEEP.tooMany : KEEP.unreachable);
      } else if (outcome.data.confirmed) onDone();
      else if (outcome.data.sent === false) setNotice(KEEP.backupNotSent);
      else setSentTo(outcome.data.email);
    } catch {
      setNotice(KEEP.unreachable);
    }
    setBusy(false);
  };

  if (sentTo) {
    return <KeepScreen head={KEEP.backupSentHead} body={KEEP.backupSentBody(sentTo)} foot={<Tonal onClick={onDone}>{KEEP.go}</Tonal>} />;
  }
  return (
    <KeepScreen head={KEEP.backupHead} body={KEEP.backupBody(title)} body2={KEEP.howItPasses} notice={notice} onSubmit={() => void protect()}
      foot={<>
        <Tonal busy={busy}>{KEEP.backupPill}</Tonal>
        <Quiet busy={busy} onClick={onDone}>{KEEP.later}</Quiet>
      </>}>
      <Box label={KEEP.backupField} type="email" inputMode="email" autoComplete="off" maxLength={254} value={email} onChange={setEmail} />
    </KeepScreen>
  );
};
