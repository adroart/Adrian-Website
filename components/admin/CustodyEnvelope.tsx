/**
 * The custody envelope ceremony: the one control that turns the standing
 * warning on the Succession desk (components/admin/Succession.tsx) into a
 * real file. No envelope has ever been made, because the only way to build
 * one was a Terminal script (~/.claude/commands/awcustody.md), and that
 * friction meant it never happened.
 *
 * Self-contained on purpose: Succession.tsx is under active, separate
 * development (new fields, new warnings) and this component is meant to
 * drop into it as one import and one render line, so the two files never
 * fight over the same lines in a merge. Everything the ceremony needs, its
 * own state, its own error copy, its own fetch, lives here.
 *
 * The flow:
 *   1. POST /api/admin/custody-keys (functions/api/admin/custody-keys.js),
 *      behind the registry step-up unlock already, so this component does
 *      not re-check that; it is only ever rendered from a page that already
 *      gates on it. The response is the bare `CustodyKeys` shape, no `ok`
 *      wrapper.
 *   2. Generate a fresh passphrase locally (utils/custodyPassphrase.ts,
 *      dynamically imported so its bundled wordlist is not paid for until
 *      this ceremony actually starts).
 *   3. Show the words once, the way a wallet shows a seed phrase.
 *   4. Ask him to retype two of them, chosen at random, so a passphrase
 *      nobody actually recorded cannot slip through.
 *   5. Encrypt with buildCustodyEnvelope (utils/custodyEnvelope.ts, only
 *      ever imported here, never modified) and save custody-envelope.json
 *      via a Blob download.
 *   6. Call onEnvelopeMade(date), if given, and stop. This component never
 *      writes to the succession settings itself; the caller decides where
 *      that date belongs.
 *
 * The passphrase and the keys never leave the browser: no fetch body, no
 * URL, no localStorage/sessionStorage, no log. Both are cleared from this
 * component's state the moment the envelope has been built and downloaded.
 */
import React, { useState } from 'react';
import { adminUI } from './AdminPage';
import AdminAside from './AdminAside';
import { buildCustodyEnvelope, validateCustodyKeys, type CustodyKeys } from '../../utils/custodyEnvelope';

const { Brass, Field, Quiet } = adminUI;

export type CustodyEnvelopeProps = {
  /**
   * Called once, right after custody-envelope.json has been built and
   * downloaded, with today's date as YYYY-MM-DD. Optional: a caller with
   * nowhere to put the date yet can simply omit it. This component never
   * reaches into any settings save itself.
   */
  onEnvelopeMade?: (date: string) => void;
  /** True once an envelope has been made before: the start button then
   *  stands back as a quiet one, since it is no longer the next step. */
  again?: boolean;
};

type Stage = 'idle' | 'passphrase' | 'verify' | 'done';

function messageFor(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

/**
 * The handful of error codes /api/admin/custody-keys can actually return
 * (functions/api/admin/custody-keys.js: requireRegistryUnlock,
 * requireDb, the recovery-export-not-configured check, and its own audit
 * write), plus a fallback for any code shaped like a complete sentence
 * already (functions/api/_lib/keeper.js's migrationNotApplied returns one),
 * which is more useful shown as-is than hidden behind a generic message.
 */
function remedyForCustodyKeys(errorCode: string, fallback: string): string {
  if (errorCode === 'registry_recovery_export_not_configured') {
    return 'The encrypted archive is not configured yet. See docs/finish-setup.md for REGISTRY_RECOVERY_EXPORT_KEY and REGISTRY_RECOVERY_EXPORT_KEY_ID.';
  }
  if (errorCode === 'registry_locked') return 'Private registry access expired. Unlock it again.';
  if (errorCode === 'registry_unlock_not_configured') return 'Registry unlock is not configured on the server yet.';
  if (errorCode === 'audit_unavailable') return 'The audit log could not be written, so the keys were not returned. Nothing was exported.';
  if (errorCode && /[.!?]$/.test(errorCode.trim())) return errorCode;
  return fallback;
}

function downloadJsonBlob(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

const CustodyEnvelope: React.FC<CustodyEnvelopeProps> = ({ onEnvelopeMade, again = false }) => {
  const [stage, setStage] = useState<Stage>('idle');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [custodyKeys, setCustodyKeys] = useState<CustodyKeys | null>(null);
  const [words, setWords] = useState<string[] | null>(null);
  const [entropyBits, setEntropyBits] = useState<number | null>(null);
  const [verifyIndices, setVerifyIndices] = useState<[number, number] | null>(null);
  const [verifyInputA, setVerifyInputA] = useState('');
  const [verifyInputB, setVerifyInputB] = useState('');
  const [verifyError, setVerifyError] = useState('');

  const reset = () => {
    setStage('idle');
    setBusy(false);
    setError('');
    setCustodyKeys(null);
    setWords(null);
    setEntropyBits(null);
    setVerifyIndices(null);
    setVerifyInputA('');
    setVerifyInputB('');
    setVerifyError('');
  };

  /** Steps 1 and 2: read the keys, then generate a fresh passphrase. */
  const begin = async () => {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/admin/custody-keys', { method: 'POST' });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        const errorCode = typeof (data as { error?: unknown } | null)?.error === 'string'
          ? (data as { error: string }).error : '';
        throw new Error(remedyForCustodyKeys(errorCode, `Could not read the recovery keys (${response.status}).`));
      }
      let keys: CustodyKeys;
      try {
        validateCustodyKeys(data);
        keys = data as CustodyKeys;
      } catch {
        throw new Error('The recovery keys came back in a shape this page does not recognize.');
      }
      // Lazy-loaded here, and only here: the wordlist bundled inside
      // utils/custodyPassphrase.ts stays out of this component's own chunk
      // until a passphrase is actually being generated.
      const { generateCustodyPassphrase } = await import('../../utils/custodyPassphrase');
      const passphrase = generateCustodyPassphrase();
      setCustodyKeys(keys);
      setWords(passphrase.words);
      setEntropyBits(passphrase.entropyBits);
      setStage('passphrase');
    } catch (caught) {
      setError(messageFor(caught, 'Could not begin building the envelope.'));
    } finally {
      setBusy(false);
    }
  };

  /**
   * Step 4: pick two of the six words at random and ask him to retype them.
   * A checkbox proves nothing; retyping two words proves the paper copy
   * exists and is legible. Two rather than one balances that proof against
   * turning the screen into a chore; six would just be reading the screen
   * back to itself.
   */
  const proceedToVerify = async () => {
    if (!words) return;
    const { randomWordlistIndex } = await import('../../utils/custodyPassphrase');
    const first = randomWordlistIndex(words.length);
    let second = randomWordlistIndex(words.length);
    while (second === first) second = randomWordlistIndex(words.length);
    setVerifyIndices(first < second ? [first, second] : [second, first]);
    setVerifyInputA('');
    setVerifyInputB('');
    setVerifyError('');
    setStage('verify');
  };

  const backToPassphrase = () => {
    setVerifyInputA('');
    setVerifyInputB('');
    setVerifyError('');
    setStage('passphrase');
  };

  /** Step 5: encrypt and download. Step 6: report the date, nothing else. */
  const confirmAndBuild = async () => {
    if (!words || !verifyIndices || !custodyKeys) return;
    const [first, second] = verifyIndices;
    const normalize = (value: string) => value.trim().toLowerCase();
    if (normalize(verifyInputA) !== words[first] || normalize(verifyInputB) !== words[second]) {
      setVerifyError("That doesn't match what you wrote down. Check the paper copy and try again.");
      return;
    }
    setVerifyError('');
    setBusy(true);
    setError('');
    try {
      const passphrase = words.join(' ');
      const envelope = await buildCustodyEnvelope({ passphrase, keys: custodyKeys });
      downloadJsonBlob('custody-envelope.json', envelope);
      const madeAt = new Date().toISOString().slice(0, 10);
      // The passphrase and the keys have done their one job. Drop them from
      // state now rather than let them sit around for the rest of the
      // session.
      setWords(null);
      setEntropyBits(null);
      setCustodyKeys(null);
      setVerifyIndices(null);
      setVerifyInputA('');
      setVerifyInputB('');
      setStage('done');
      onEnvelopeMade?.(madeAt);
    } catch (caught) {
      setError(messageFor(caught, 'Could not build the envelope.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-ceremony">
      {stage === 'idle' && (
        <>
          <AdminAside label="Before you start">
            <p className="admin-quiet">
              Have a pen and two sheets of paper ready. The words are shown once. If the paper is lost,
              nobody, including you, can recover them. The paper must never be kept in the same place as
              the key file.
            </p>
            <p className="admin-quiet">
              The words are picked in this browser and never leave it. The key file is locked with them
              here too, then saved to your Downloads folder.
            </p>
          </AdminAside>
          <div className="admin-shelf mt-6">
            {again ? (
              <Quiet onClick={() => void begin()}>{busy ? 'Getting ready' : 'Make new words'}</Quiet>
            ) : (
              <Brass onClick={() => void begin()}>{busy ? 'Getting ready' : 'Show my six words'}</Brass>
            )}
          </div>
          {error && <p className="admin-say">{error}</p>}
        </>
      )}

      {stage === 'passphrase' && words && (
        <>
          <p className="admin-say">
            This is shown once. Write these six words on paper, in order, twice. One copy for each of your
            two places.
          </p>
          <ol className="admin-words">
            {words.map((word, index) => (
              <li key={index}>
                <span className="admin-word-n">{index + 1}</span>
                <span className="admin-word">{word}</span>
              </li>
            ))}
          </ol>
          <p className="admin-quiet">
            {Math.round((entropyBits ?? 0) * 10) / 10} bits of randomness. Nobody can guess this.
          </p>
          <div className="admin-shelf mt-6">
            <Brass onClick={() => void proceedToVerify()}>I wrote them down</Brass>
            <Quiet onClick={reset}>Cancel</Quiet>
          </div>
        </>
      )}

      {stage === 'verify' && verifyIndices && (
        <>
          <p className="admin-say">
            From your paper, type word {verifyIndices[0] + 1} and word {verifyIndices[1] + 1}. This proves the
            paper is right before the key file is made.
          </p>
          <form
            onSubmit={(event) => { event.preventDefault(); void confirmAndBuild(); }}
            className="grid gap-5 max-w-sm mt-7"
          >
            <Field label={`Word ${verifyIndices[0] + 1}`} value={verifyInputA} onChange={setVerifyInputA} />
            <Field label={`Word ${verifyIndices[1] + 1}`} value={verifyInputB} onChange={setVerifyInputB} />
            <div className="admin-shelf mt-2">
              <Brass onClick={() => void confirmAndBuild()}>
                {busy ? 'Making the key file' : 'Make the key file'}
              </Brass>
              <Quiet onClick={backToPassphrase}>Show the words again</Quiet>
            </div>
            {verifyError && <p className="admin-say">{verifyError}</p>}
            {error && <p className="admin-say">{error}</p>}
          </form>
        </>
      )}

      {stage === 'done' && (
        <p className="admin-say">
          Done. custody-envelope.json is in your Downloads folder. Put it in your registry folder with the
          private backup, and keep the paper somewhere else.
        </p>
      )}
    </div>
  );
};

export default CustodyEnvelope;
