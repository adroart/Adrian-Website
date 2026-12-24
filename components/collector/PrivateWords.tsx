import React, { useEffect, useState } from 'react';
import { getPrivateWordsChoice, setPrivateWordsChoice, type PrivateWordsAtPassing } from './api';
import { PLACEHOLDERS } from './copy';
import { KEEP } from './keepIt/copy';
import { C, F } from './tokens';
import { Flag } from './ui';

/**
 * What happens to a keeper's private words when the piece passes on (canon
 * G76): shared with the next keeper unless this is ticked. It appears only
 * once the saved choice has been read, so it never shows one that is not true.
 */
const DESTROY = 'Destroy my private words when this piece is passed on';
PLACEHOLDERS.add(DESTROY);
/* the other lines are words the keeper's screens already use */
const SHARED_NOTE = 'What you kept private travels with the piece and only whoever holds it can open it.';
const DESTROY_NOTE = 'This cannot be undone.';

export const PrivateWords: React.FC<{ publicCode: string }> = ({ publicCode }) => {
  const [choice, setChoice] = useState<PrivateWordsAtPassing | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    setChoice(null);
    getPrivateWordsChoice(publicCode)
      .then(outcome => { if (current && outcome.ok) setChoice(outcome.data.atPassing); })
      .catch(() => { /* not shown until it can be read */ });
    return () => { current = false; };
  }, [publicCode]);

  if (!choice) return null;

  const choose = async (next: PrivateWordsAtPassing) => {
    setBusy(true);
    setFailed(false);
    try {
      const outcome = await setPrivateWordsChoice(publicCode, next);
      if (outcome.ok) setChoice(outcome.data.atPassing);
      else setFailed(true);
    } catch {
      setFailed(true);
    }
    setBusy(false);
  };

  return (
    <div style={{ padding: '14px 0', borderTop: `1px solid ${C.hairStrong}`, fontFamily: F.body, fontSize: 'var(--text-body)', lineHeight: 1.5, color: C.ink }}>
      <label style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', minHeight: 'var(--control-h)' }}>
        <input
          type="checkbox"
          checked={choice === 'destroy'}
          disabled={busy}
          onChange={event => void choose(event.target.checked ? 'destroy' : 'share')}
        />
        <Flag text={DESTROY} />
      </label>
      <p style={{ margin: 0, color: C.inkBody }}><Flag text={choice === 'destroy' ? DESTROY_NOTE : SHARED_NOTE} /></p>
      {failed && <p role="alert" style={{ margin: 0 }}><Flag text={KEEP.unreachable} /></p>}
    </div>
  );
};
