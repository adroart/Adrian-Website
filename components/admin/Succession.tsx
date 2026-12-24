/**
 * Succession (/admin/succession): one page that makes the registry safe to
 * hand on, written as four steps with a status at the top.
 *
 * Adrian (2026-12-17) found the old desk confusing: four numbered parts
 * (status, record, downloads, reference), mono state words, three exports to
 * tell apart, and a save button that had to be pressed after the ceremony.
 * This version asks one question per card and says what is done:
 *
 *   1. Make your recovery words  (CustodyEnvelope: six words on paper, and
 *      custody-envelope.json). The date is saved the moment it finishes.
 *   2. Download the private backup  (registry-private-recovery.json).
 *   3. Write down who to call  (the four blanks the successor guide prints).
 *   4. Practise once a year  (one button that records today).
 *
 * Everything below the status needs the registry unlock, which is a fresh
 * Google sign-in (components/registry/SignInAgainToUnlock.tsx). The typed
 * secret stays as a fold for the rare day Google is not to hand.
 *
 * What the page cannot know, it says plainly: the server keeps no record of
 * downloads (this browser remembers its own last one, a date and nothing
 * else), it cannot check the paper, and it cannot watch a practice happen.
 *
 * Styles: the succ-* classes in src/index.css, built only from the admin
 * tokens in src/master.css. Cormorant for titles, Lora for reading, Karla
 * for small labels. No mono.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { AdminAlert, AdminPage, AdminPageHeader, adminUI } from './AdminPage';
import AdminAside from './AdminAside';
import CustodyEnvelope from './CustodyEnvelope';
import { SignInAgainToUnlock } from '../registry/SignInAgainToUnlock';
import {
  emptySuccessionRecord,
  fillHandbookBlanks,
  sanitizeSuccessionField,
  successionFieldsComplete,
  successionReadiness,
  type SuccessionRecord,
} from '../../utils/adminSuccession';
import {
  HANDBOOK_SOURCE,
  SUCCESSOR_HANDBOOK_FILENAME,
  renderSuccessorHandbookHtml,
} from '../../functions/api/_lib/successorHandbook.js';

const { Brass, Field, Quiet } = adminUI;


/** Where this browser remembers its own last backup download. A date only. */
const BACKUP_REMEMBERED_KEY = 'succession.backupDownloadedOn';

/** A practice counts for a year. */
const PRACTICE_GOOD_FOR_DAYS = 365;

type ConfigStatus = {
  recoveryExportConfigured: boolean;
  recordsBucketConfigured: boolean;
  driveConfigured: boolean;
  /** Whether every line is in ledger.txt on GitHub; null when that is not switched on. */
  ledgerFile: { lines: number; waiting: number; problem: string | null; written: boolean } | null;
  /** The last report of the safe copies job; null when it has never run. */
  safeCopies: {
    at: string; ok: boolean; lastGoodAt: string | null; late: boolean;
    places: { name: string; ok: boolean; files: number; waiting: number }[];
  } | null;
};

const emptyConfigStatus: ConfigStatus = {
  recoveryExportConfigured: false,
  recordsBucketConfigured: false,
  driveConfigured: false,
  ledgerFile: null,
  safeCopies: null,
};

type Tone = 'done' | 'todo' | 'off';

/** One plain sentence on the ledger file, for the foot of the page. */
function ledgerLine(ledger: ConfigStatus['ledgerFile']): string {
  if (!ledger) return 'Not switched on yet.';
  if (ledger.problem?.startsWith('ledger_')) {
    return 'A line in the file was changed or taken out. Nothing more is written until that is put right.';
  }
  if (ledger.problem) {
    return `${ledger.waiting} still to be written. GitHub could not be reached, or no longer takes the key.`;
  }
  return ledger.written ? `Every line is written, ${ledger.lines} so far.` : 'Writing.';
}

/** One plain sentence on the safe copies, place by place. */
function safeCopiesLine(copies: ConfigStatus['safeCopies']): string {
  if (!copies) return 'Not switched on yet.';
  const looked = copies.lastGoodAt
    ? `Last looked ${new Date(copies.lastGoodAt).toLocaleDateString()}${copies.late ? ', which is late' : ''}.`
    : 'Not complete yet.';
  const places = copies.places.map((place) => (
    `${place.name}: ${place.ok ? `${place.files} files` : 'failed'}${place.waiting ? `, ${place.waiting} still to come` : ''}`
  )).join(' · ');
  return places ? `${looked} ${places}` : looked;
}

function messageFor(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

const RECOVERY_EXPORT_REMEDY = [
  'The private backup is not set up on the server yet. Set two Cloudflare secrets, the same way',
  'REGISTRY_STEP_UP_SECRET was set (docs/finish-setup.md):',
  '',
  'openssl rand -base64 32',
  'npx wrangler pages secret put REGISTRY_RECOVERY_EXPORT_KEY --project-name adrian-website',
  '',
  'Then a short plaintext label for that key version, for example rk1:',
  '',
  'npx wrangler pages secret put REGISTRY_RECOVERY_EXPORT_KEY_ID --project-name adrian-website',
  '',
  'Redeploy afterward. Pages Functions only read new values on a fresh deployment.',
].join('\n');

const RECORDS_BUCKET_REMEDY = 'The R2 backup bucket is not bound yet. See docs/finish-setup.md, Step 4, to create adrian-artwork-registry-backup and bind it as ARTWORK_REGISTRY_BACKUP.';
const DRIVE_REMEDY = 'Google Drive sync is not set up yet. See docs/finish-setup.md for GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_DRIVE_REFRESH_TOKEN, and the optional GOOGLE_DRIVE_FOLDER_ID.';

function remedyFor(errorCode: string, fallback: string): string {
  if (errorCode === 'registry_recovery_export_not_configured') return RECOVERY_EXPORT_REMEDY;
  if (errorCode === 'records_bucket_not_configured') return RECORDS_BUCKET_REMEDY;
  if (errorCode === 'drive_not_configured') return DRIVE_REMEDY;
  if (errorCode === 'registry_locked') return 'The private registry closed again. Sign in again to open it.';
  return fallback;
}

/** Fetch a file endpoint and save it as a blob, so a non-200 response (a 503
 *  with a JSON remedy body, most often) is read and surfaced as a message
 *  instead of opening as raw JSON in a new browser tab. */
async function downloadViaBlob(url: string, fallbackFilename: string): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) {
    let errorCode = '';
    try {
      const data = await response.json();
      errorCode = typeof data?.error === 'string' ? data.error : '';
    } catch {
      // not JSON; fall through to the generic message
    }
    throw new Error(remedyFor(errorCode, `Download failed (${response.status}).`));
  }
  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = /filename="([^"]+)"/.exec(disposition);
  saveBlob(blob, match ? match[1] : fallbackFilename);
}

function saveBlob(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** 2026-12-17 reads as 17 Dec 2026. Noon UTC, so no time zone moves the day. */
function readableDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function daysSince(isoDate: string): number {
  const parsed = new Date(`${isoDate}T12:00:00Z`).getTime();
  if (Number.isNaN(parsed)) return Infinity;
  return (Date.now() - parsed) / 86_400_000;
}

function readRememberedBackup(): string {
  try {
    return window.localStorage.getItem(BACKUP_REMEMBERED_KEY) || '';
  } catch {
    return '';
  }
}

function rememberBackup(date: string): void {
  try {
    window.localStorage.setItem(BACKUP_REMEMBERED_KEY, date);
  } catch {
    // Private browsing or storage switched off: the download still happened.
  }
}

function recordFrom(data: { fields?: Partial<SuccessionRecord> } | null | undefined): SuccessionRecord {
  return {
    passkeySealedAt: data?.fields?.passkeySealedAt || '',
    passkeySecondCopyAt: data?.fields?.passkeySecondCopyAt || '',
    familyContact: data?.fields?.familyContact || '',
    technicalHelper: data?.fields?.technicalHelper || '',
    custodyEnvelopeMadeAt: data?.fields?.custodyEnvelopeMadeAt || '',
    custodyDrillLastRunAt: data?.fields?.custodyDrillLastRunAt || '',
  };
}

const Status: React.FC<{ tone: Tone; children: React.ReactNode }> = ({ tone, children }) => (
  <span className={`succ-status succ-status-${tone}`}>{children}</span>
);

/** One row. Closed, it is a number, a title and a status. Open, it is one
 *  sentence and one thing to press. Only one row is open at a time. */
const Row: React.FC<React.PropsWithChildren<{
  n: number;
  title: string;
  tone: Tone;
  status: string;
  done: boolean;
  open: boolean;
  onToggle: () => void;
}>> = ({ n, title, tone, status, done, open, onToggle, children }) => (
  <li className={open ? 'succ-row succ-row-open' : 'succ-row'}>
    <button type="button" className="succ-row-head" aria-expanded={open} onClick={onToggle}>
      <span className={done ? 'succ-dot succ-dot-done' : 'succ-dot'}>{n}</span>
      <span className="succ-row-title">{title}</span>
      <Status tone={tone}>{status}</Status>
    </button>
    {open && <div className="succ-row-body">{children}</div>}
  </li>
);

const Succession: React.FC = () => {
  const [checkingUnlock, setCheckingUnlock] = useState(true);
  const [unlocked, setUnlocked] = useState(false);
  const [unlockSecret, setUnlockSecret] = useState('');
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockError, setUnlockError] = useState('');

  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [fields, setFields] = useState<SuccessionRecord>(emptySuccessionRecord);
  const [config, setConfig] = useState<ConfigStatus>(emptyConfigStatus);

  const [draft, setDraft] = useState<SuccessionRecord>(emptySuccessionRecord);
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');
  const [dateSaveError, setDateSaveError] = useState('');

  const [openRow, setOpenRow] = useState<number | null>(null);
  const [backupOn, setBackupOn] = useState('');
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [archiveError, setArchiveError] = useState('');
  const [recordsBusy, setRecordsBusy] = useState(false);
  const [recordsError, setRecordsError] = useState('');
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveStatus, setDriveStatus] = useState('');

  const readiness = successionReadiness(unlocked, config.recoveryExportConfigured);

  const loadState = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await fetch('/api/admin/succession');
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.ok) {
        throw new Error(remedyFor(data?.error, `Could not read the succession state (${response.status}).`));
      }
      const loaded = recordFrom(data);
      setFields(loaded);
      setDraft(loaded);
      setConfig({
        recoveryExportConfigured: Boolean(data.recoveryExportConfigured),
        recordsBucketConfigured: Boolean(data.recordsBucketConfigured),
        driveConfigured: Boolean(data.driveConfigured),
        ledgerFile: data.ledgerFile ?? null,
        safeCopies: data.safeCopies ?? null,
      });
    } catch (error) {
      setLoadError(messageFor(error, 'Could not read the succession state.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setBackupOn(readRememberedBackup());
    setCheckingUnlock(true);
    fetch('/api/admin/registry-unlock')
      .then((response) => response.json().catch(() => ({})))
      .then((data) => setUnlocked(data?.unlocked === true))
      .catch(() => setUnlocked(false))
      .finally(() => setCheckingUnlock(false));
  }, []);

  useEffect(() => {
    if (unlocked) void loadState();
  }, [unlocked, loadState]);

  const unlock = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const secret = unlockSecret;
    if (!secret) return;
    setUnlockBusy(true);
    setUnlockError('');
    setUnlockSecret('');
    try {
      const response = await fetch('/api/admin/registry-unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.ok) throw new Error(data?.error || 'Unlock failed.');
      setUnlocked(true);
    } catch (error) {
      setUnlocked(false);
      setUnlockError(messageFor(error, 'Could not open the registry.'));
    } finally {
      setUnlockBusy(false);
    }
  };

  const lock = async () => {
    setUnlockBusy(true);
    try {
      await fetch('/api/admin/registry-unlock', { method: 'DELETE' });
    } finally {
      setUnlocked(false);
      setUnlockBusy(false);
    }
  };

  /** One save for the whole record. The server replaces the row, so the
   *  caller always sends every field. */
  const saveRecord = async (next: SuccessionRecord): Promise<SuccessionRecord> => {
    const response = await fetch('/api/admin/succession', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.ok) {
      throw new Error(remedyFor(data?.error, `Could not save (${response.status}).`));
    }
    const saved = recordFrom(data);
    setFields(saved);
    return saved;
  };

  /** Step 3: save the four lines. The two dates ride along as they stand. */
  const savePeople = async (event?: React.FormEvent) => {
    event?.preventDefault();
    setSaveBusy(true);
    setSaveError('');
    setSaveSuccess('');
    try {
      const saved = await saveRecord({
        ...fields,
        passkeySealedAt: draft.passkeySealedAt,
        passkeySecondCopyAt: draft.passkeySecondCopyAt,
        familyContact: draft.familyContact,
        technicalHelper: draft.technicalHelper,
      });
      setDraft(saved);
      setSaveSuccess('Saved.');
    } catch (error) {
      setSaveError(messageFor(error, 'Could not save.'));
    } finally {
      setSaveBusy(false);
    }
  };

  /** Steps 1 and 4: record a date the moment the act is done. Typed but
   *  unsaved lines in step 3 are left alone. */
  const saveDate = async (key: 'custodyEnvelopeMadeAt' | 'custodyDrillLastRunAt', date: string) => {
    setDateSaveError('');
    try {
      const saved = await saveRecord({ ...fields, [key]: sanitizeSuccessionField(date) });
      setDraft((current) => ({ ...current, [key]: saved[key] }));
    } catch (error) {
      setDateSaveError(messageFor(error, 'Could not save the date.'));
    }
  };

  const downloadArchive = async () => {
    setArchiveBusy(true);
    setArchiveError('');
    try {
      await downloadViaBlob('/api/admin/registry-recovery-export', 'registry-private-recovery.json');
      const on = today();
      rememberBackup(on);
      setBackupOn(on);
    } catch (error) {
      setArchiveError(messageFor(error, 'Could not download the private backup.'));
    } finally {
      setArchiveBusy(false);
    }
  };

  const downloadRecords = async () => {
    setRecordsBusy(true);
    setRecordsError('');
    try {
      await downloadViaBlob('/api/admin/records/export', 'piece-records.zip');
    } catch (error) {
      setRecordsError(messageFor(error, 'Could not download the piece records.'));
    } finally {
      setRecordsBusy(false);
    }
  };

  const syncRecordsToDrive = async () => {
    setDriveBusy(true);
    setDriveStatus('');
    try {
      const response = await fetch('/api/admin/records/export', { method: 'POST' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.ok) {
        throw new Error(remedyFor(data?.error, `Sync failed (${response.status}).`));
      }
      setDriveStatus(data.updated ? 'Piece records synced to Google Drive.' : 'Piece records created in Google Drive.');
    } catch (error) {
      setDriveStatus(messageFor(error, 'Could not sync to Google Drive.'));
    } finally {
      setDriveBusy(false);
    }
  };

  const filledHandbook = fillHandbookBlanks(HANDBOOK_SOURCE, fields);

  const downloadGuide = () => {
    const html = renderSuccessorHandbookHtml(filledHandbook);
    saveBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), SUCCESSOR_HANDBOOK_FILENAME);
  };

  /* What is done. The server answers 1, 3 and 4; this browser answers 2. */
  const serverReady = config.recoveryExportConfigured;
  const wordsDone = Boolean(fields.custodyEnvelopeMadeAt);
  const backupDone = Boolean(backupOn);
  const peopleDone = successionFieldsComplete(fields);
  const practiceDone = Boolean(fields.custodyDrillLastRunAt)
    && daysSince(fields.custodyDrillLastRunAt) <= PRACTICE_GOOD_FOR_DAYS;
  const practiceLapsed = Boolean(fields.custodyDrillLastRunAt) && !practiceDone;

  const steps: Array<{ n: number; title: string; done: boolean; tone: Tone; status: string }> = [
    {
      n: 1,
      title: 'Six words and a key file',
      done: wordsDone,
      tone: wordsDone ? 'done' : serverReady ? 'todo' : 'off',
      status: wordsDone ? `Done ${readableDate(fields.custodyEnvelopeMadeAt)}` : serverReady ? 'To do' : 'Not set up',
    },
    {
      n: 2,
      title: 'Private backup',
      done: backupDone,
      tone: backupDone ? 'done' : serverReady ? 'todo' : 'off',
      status: backupDone ? `Downloaded ${readableDate(backupOn)}` : serverReady ? 'To do' : 'Not set up',
    },
    {
      n: 3,
      title: 'Who to call',
      done: peopleDone,
      tone: peopleDone ? 'done' : 'todo',
      status: peopleDone ? 'Done' : 'To do',
    },
    {
      n: 4,
      title: 'Practise once a year',
      done: practiceDone,
      tone: practiceDone ? 'done' : 'todo',
      status: practiceDone
        ? `Done ${readableDate(fields.custodyDrillLastRunAt)}`
        : practiceLapsed ? 'Due again' : 'To do',
    },
  ];
  const nextStep = steps.find((step) => step.done === false && step.tone !== 'off')?.n ?? 0;
  const doneCount = steps.filter((step) => step.done).length;
  const shown = openRow === null ? nextStep : openRow;
  const toggle = (n: number) => setOpenRow(shown === n ? 0 : n);
  const rowProps = (n: number) => ({
    n,
    title: steps[n - 1].title,
    tone: steps[n - 1].tone,
    status: steps[n - 1].status,
    done: steps[n - 1].done,
    open: shown === n,
    onToggle: () => toggle(n),
  });

  const notSetUp = (
    <AdminAside label="Not set up on the server yet">
      <code className="admin-code" style={{ whiteSpace: 'pre-wrap' }}>{RECOVERY_EXPORT_REMEDY}</code>
    </AdminAside>
  );

  return (
    <AdminPage width="narrow">
      <div className="succ-page">
        <h1 className="succ-title">Succession</h1>
        <p className="succ-lede">
          If you can no longer look after the registry, these let someone you trust rebuild it.
        </p>

        {checkingUnlock ? (
          <p className="succ-line">Checking.</p>
        ) : readiness === 'locked' ? (
          <div className="succ-locked">
            <p className="succ-line">Sign in again to open this page. Nothing to type.</p>
            <div className="admin-shelf mt-5">
              <SignInAgainToUnlock />
            </div>
            <details className="mt-5">
              <summary className="succ-small cursor-pointer">Use the registry secret instead</summary>
              <form onSubmit={unlock} className="grid gap-4 max-w-sm mt-4">
                <Field label="Registry unlock secret" type="password" value={unlockSecret} onChange={setUnlockSecret} />
                <div className="admin-shelf">
                  <Quiet onClick={() => void unlock()}>{unlockBusy ? 'Opening' : 'Open'}</Quiet>
                </div>
                {unlockError && <p className="succ-small">{unlockError}</p>}
              </form>
            </details>
          </div>
        ) : loading ? (
          <p className="succ-line">Reading what is done.</p>
        ) : loadError ? (
          <AdminAlert tone="error" live>{loadError}</AdminAlert>
        ) : (
          <>
            <p className="succ-count">{doneCount === 4 ? 'All four done' : `${doneCount} of 4 done`}</p>
            {dateSaveError && <AdminAlert tone="error" live>{dateSaveError}</AdminAlert>}

            <ol className="succ-rows">
              <Row {...rowProps(1)}>
                <p className="succ-line">
                  Write six words on paper, twice. The page then saves a key file that only those words open.
                </p>
                {serverReady ? (
                  <CustodyEnvelope
                    again={wordsDone}
                    onEnvelopeMade={(date) => void saveDate('custodyEnvelopeMadeAt', date)}
                  />
                ) : notSetUp}
              </Row>

              <Row {...rowProps(2)}>
                <p className="succ-line">
                  The whole private registry in one locked file. Download it again after new pieces.
                </p>
                {serverReady ? (
                  <>
                    <div className="admin-shelf mt-5">
                      <Brass onClick={() => void downloadArchive()}>
                        {archiveBusy ? 'Preparing' : 'Download backup'}
                      </Brass>
                    </div>
                    {archiveError && <p className="succ-small" style={{ whiteSpace: 'pre-wrap' }}>{archiveError}</p>}
                    <p className="succ-small">
                      The server does not keep track of downloads, so only this computer remembers the date.
                    </p>
                  </>
                ) : notSetUp}
              </Row>

              <Row {...rowProps(3)}>
                <p className="succ-line">Printed in the successor guide, so they know where the paper is and who can help.</p>
                <form onSubmit={savePeople} className="succ-fields mt-5">
                  <Field
                    label="First paper copy"
                    value={draft.passkeySealedAt}
                    onChange={(value) => setDraft((current) => ({ ...current, passkeySealedAt: sanitizeSuccessionField(value) }))}
                    hint="The safe at home"
                  />
                  <Field
                    label="Second paper copy"
                    value={draft.passkeySecondCopyAt}
                    onChange={(value) => setDraft((current) => ({ ...current, passkeySecondCopyAt: sanitizeSuccessionField(value) }))}
                    hint="A bank box"
                  />
                  <Field
                    label="Call first"
                    value={draft.familyContact}
                    onChange={(value) => setDraft((current) => ({ ...current, familyContact: sanitizeSuccessionField(value) }))}
                    hint="Name and phone"
                  />
                  <Field
                    label="Technical helper"
                    value={draft.technicalHelper}
                    onChange={(value) => setDraft((current) => ({ ...current, technicalHelper: sanitizeSuccessionField(value) }))}
                    hint="Name and how to reach them"
                  />
                </form>
                <div className="admin-shelf mt-5">
                  <Brass onClick={() => void savePeople()}>{saveBusy ? 'Saving' : 'Save'}</Brass>
                  {saveSuccess && <span className="succ-small" style={{ margin: 0 }}>{saveSuccess}</span>}
                </div>
                {saveError && <AdminAlert tone="error" live>{saveError}</AdminAlert>}
              </Row>

              <Row {...rowProps(4)}>
                <p className="succ-line">
                  With your helper, open the backup into a throwaway copy using the paper and the key file. The
                  successor guide has the steps.
                </p>
                <div className="admin-shelf mt-5">
                  <Brass onClick={() => void saveDate('custodyDrillLastRunAt', today())}>We practised today</Brass>
                </div>
              </Row>
            </ol>

            <p className="succ-rule">
              Keep the paper and the files in different places. Whoever holds both holds the whole registry.
            </p>

            <p className="succ-small">The ledger on GitHub: {ledgerLine(config.ledgerFile)}</p>
            <p className="succ-small">Safe copies: {safeCopiesLine(config.safeCopies)}</p>

            <div className="succ-foot">
              <button type="button" onClick={downloadGuide}>Successor guide</button>
              <button type="button" onClick={() => void downloadRecords()}>{recordsBusy ? 'Preparing' : 'Public records'}</button>
              {config.driveConfigured && (
                <button type="button" onClick={() => void syncRecordsToDrive()}>{driveBusy ? 'Syncing' : 'Sync to Drive'}</button>
              )}
              <button type="button" onClick={() => void lock()}>{unlockBusy ? 'Locking' : 'Lock the registry'}</button>
            </div>
            {recordsError && <p className="succ-small">{recordsError}</p>}
            {driveStatus && <p className="succ-small">{driveStatus}</p>}
          </>
        )}
      </div>
    </AdminPage>
  );
};

export default Succession;
