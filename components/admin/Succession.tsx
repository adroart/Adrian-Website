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
import { Link } from 'react-router-dom';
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
  renderHandbookMarkdown,
  renderSuccessorHandbookHtml,
} from '../../functions/api/_lib/successorHandbook.js';

const { Brass, Field, Quiet } = adminUI;

const handbookProseClass = [
  'font-serif text-body leading-relaxed text-wood-700 max-w-[42rem]',
  '[&_h1]:font-title [&_h1]:text-3xl [&_h1]:text-wood-900 [&_h1]:mb-4',
  '[&_h2]:font-title [&_h2]:text-2xl [&_h2]:text-wood-900 [&_h2]:mt-10 [&_h2]:mb-2',
  '[&_h3]:italic [&_h3]:text-wood-800 [&_h3]:mt-7 [&_h3]:mb-2',
  '[&_p]:mb-4', '[&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-4', '[&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mb-4',
  '[&_li]:mb-1.5', '[&_strong]:font-semibold [&_strong]:text-wood-900',
  '[&_code]:font-mono [&_code]:text-meta [&_code]:bg-wood-100 [&_code]:px-1 [&_code]:break-all',
  '[&_pre]:bg-wood-100 [&_pre]:p-3 [&_pre]:overflow-x-auto [&_pre]:mb-4 [&_pre_code]:bg-transparent [&_pre_code]:break-normal',
].join(' ');

/** Where this browser remembers its own last backup download. A date only. */
const BACKUP_REMEMBERED_KEY = 'succession.backupDownloadedOn';

/** A practice counts for a year. */
const PRACTICE_GOOD_FOR_DAYS = 365;

type ConfigStatus = {
  recoveryExportConfigured: boolean;
  recordsBucketConfigured: boolean;
  driveConfigured: boolean;
};

const emptyConfigStatus: ConfigStatus = {
  recoveryExportConfigured: false,
  recordsBucketConfigured: false,
  driveConfigured: false,
};

type Tone = 'done' | 'todo' | 'off';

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

/** One step: a boxed card with its number, title, status and what to do. */
const Step: React.FC<React.PropsWithChildren<{
  n: number;
  title: string;
  tone: Tone;
  status: string;
  current: boolean;
}>> = ({ n, title, tone, status, current, children }) => (
  <section id={`step-${n}`} className={current ? 'succ-step succ-step-current' : 'succ-step'}>
    <header>
      <div>
        <span className="succ-eyebrow">{current ? `Step ${n} · Do this next` : `Step ${n}`}</span>
        <h2>{title}</h2>
      </div>
      <Status tone={tone}>{status}</Status>
    </header>
    {children}
  </section>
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
      setSaveSuccess('Saved. The successor guide now carries these.');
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
  const handbookHtml = renderHandbookMarkdown(filledHandbook);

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

  const steps: Array<{ n: number; label: string; done: boolean; tone: Tone; status: string }> = [
    {
      n: 1,
      label: 'Recovery words and key file',
      done: wordsDone,
      tone: wordsDone ? 'done' : serverReady ? 'todo' : 'off',
      status: wordsDone ? `Done ${readableDate(fields.custodyEnvelopeMadeAt)}` : serverReady ? 'To do' : 'Not set up',
    },
    {
      n: 2,
      label: 'Private backup',
      done: backupDone,
      tone: backupDone ? 'done' : serverReady ? 'todo' : 'off',
      status: backupDone ? `Downloaded ${readableDate(backupOn)}` : serverReady ? 'To do' : 'Not set up',
    },
    {
      n: 3,
      label: 'Who to call',
      done: peopleDone,
      tone: peopleDone ? 'done' : 'todo',
      status: peopleDone ? 'Done' : 'To do',
    },
    {
      n: 4,
      label: 'Yearly practice',
      done: practiceDone,
      tone: practiceDone ? 'done' : 'todo',
      status: practiceDone
        ? `Done ${readableDate(fields.custodyDrillLastRunAt)}`
        : practiceLapsed ? 'Due again' : 'To do',
    },
  ];
  const nextStep = steps.find((step) => step.done === false && step.tone !== 'off')?.n ?? 0;
  const step = (n: number) => steps[n - 1];

  const notSetUp = (
    <AdminAside label="How to set it up">
      <code className="admin-code" style={{ whiteSpace: 'pre-wrap' }}>{RECOVERY_EXPORT_REMEDY}</code>
    </AdminAside>
  );

  return (
    <AdminPage width="medium">
      <div className="admin-run">
        <AdminPageHeader eyebrow="Keeping the registry safe" title="Succession" />
        <p className="admin-lede">
          If you can no longer look after the registry, someone you trust can rebuild it. They need three things
          you make here: six words on paper, a key file, and a private backup.
        </p>

        {checkingUnlock ? (
          <p className="admin-say">Checking whether the private registry is open.</p>
        ) : readiness === 'locked' ? (
          <section className="succ-step succ-step-current">
            <span className="succ-eyebrow">First</span>
            <h2>Open the private registry</h2>
            <p className="admin-say">
              This page works with the private registry, so it asks you to sign in again with Google. You come
              straight back here with it open. Nothing to type.
            </p>
            <div className="admin-shelf mt-6">
              <SignInAgainToUnlock />
            </div>
            <details className="mt-6">
              <summary className="admin-quiet cursor-pointer">Use the registry secret instead</summary>
              <form onSubmit={unlock} className="grid gap-6 max-w-sm mt-6">
                <Field
                  label="Registry unlock secret"
                  type="password"
                  value={unlockSecret}
                  onChange={setUnlockSecret}
                />
                <div className="admin-shelf">
                  <Quiet onClick={() => void unlock()}>{unlockBusy ? 'Opening' : 'Open the registry'}</Quiet>
                </div>
                {unlockError && <p className="admin-say">{unlockError}</p>}
              </form>
            </details>
          </section>
        ) : loading ? (
          <p className="admin-say">Reading what is done.</p>
        ) : loadError ? (
          <AdminAlert tone="error" live>{loadError}</AdminAlert>
        ) : (
          <>
            <nav className="succ-kit" aria-label="Your safety kit">
              <h2>Your safety kit</h2>
              <ol>
                {steps.map((item) => (
                  <li key={item.n}>
                    <a href={`#step-${item.n}`}>
                      <span className="succ-n">{item.n}</span>
                      <span>{item.label}</span>
                      <Status tone={item.tone}>{item.status}</Status>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
            {nextStep === 0 && serverReady && (
              <p className="admin-say">
                All four are done. Come back after you register new pieces, to download a fresh backup, and once a
                year to practise.
              </p>
            )}
            {dateSaveError && <AdminAlert tone="error" live>{dateSaveError}</AdminAlert>}

            <Step
              n={1}
              title="Make your recovery words"
              tone={step(1).tone}
              status={step(1).status}
              current={nextStep === 1}
            >
              <p className="admin-say">
                The page picks six words. You write them on paper, twice. Then it saves a key file,
                custody-envelope.json, that only those six words can open. Together they open the private backup
                in step 2, even if this website and its Cloudflare account are gone.
              </p>
              {serverReady ? (
                <CustodyEnvelope
                  again={wordsDone}
                  onEnvelopeMade={(date) => void saveDate('custodyEnvelopeMadeAt', date)}
                />
              ) : notSetUp}
              {wordsDone && (
                <p className="admin-quiet">
                  This page cannot check the paper. The date is when the key file was last made here.
                </p>
              )}
            </Step>

            <Step
              n={2}
              title="Download the private backup"
              tone={step(2).tone}
              status={step(2).status}
              current={nextStep === 2}
            >
              <p className="admin-say">
                One locked file holding the whole private registry: every piece, every keeper, every Ownership Code.
                Without the key file and the words it reveals nothing. Download it again after you register new
                pieces, and replace the old copy.
              </p>
              {serverReady ? (
                <>
                  <div className="admin-shelf mt-6">
                    {nextStep === 2 ? (
                      <Brass onClick={() => void downloadArchive()}>
                        {archiveBusy ? 'Preparing' : 'Download private backup'}
                      </Brass>
                    ) : (
                      <Quiet onClick={() => void downloadArchive()}>
                        {archiveBusy ? 'Preparing' : 'Download private backup'}
                      </Quiet>
                    )}
                  </div>
                  {archiveError && <p className="admin-say" style={{ whiteSpace: 'pre-wrap' }}>{archiveError}</p>}
                  <p className="admin-quiet">
                    {backupOn
                      ? `This computer last downloaded it on ${readableDate(backupOn)}. `
                      : ''}
                    The server does not keep track of downloads, so only this computer remembers.
                  </p>
                </>
              ) : notSetUp}
            </Step>

            <Step
              n={3}
              title="Write down who to call"
              tone={step(3).tone}
              status={step(3).status}
              current={nextStep === 3}
            >
              <p className="admin-say">
                These four lines go into the successor guide, so whoever reads it knows where the paper is and who
                can help.
              </p>
              <form onSubmit={savePeople} className="grid gap-5 mt-6 max-w-xl">
                <Field
                  label="Where the first paper copy is"
                  value={draft.passkeySealedAt}
                  onChange={(value) => setDraft((current) => ({ ...current, passkeySealedAt: sanitizeSuccessionField(value) }))}
                  hint="For example, the safe at home"
                />
                <Field
                  label="Where the second paper copy is"
                  value={draft.passkeySecondCopyAt}
                  onChange={(value) => setDraft((current) => ({ ...current, passkeySecondCopyAt: sanitizeSuccessionField(value) }))}
                  hint="Somewhere else, for example a bank box"
                />
                <Field
                  label="Who to call first"
                  value={draft.familyContact}
                  onChange={(value) => setDraft((current) => ({ ...current, familyContact: sanitizeSuccessionField(value) }))}
                  hint="A name and a phone number"
                />
                <Field
                  label="Who can do the technical work"
                  value={draft.technicalHelper}
                  onChange={(value) => setDraft((current) => ({ ...current, technicalHelper: sanitizeSuccessionField(value) }))}
                  hint="A developer, and how to reach them"
                />
                <div className="admin-shelf mt-2">
                  {nextStep === 3 ? (
                    <Brass onClick={() => void savePeople()}>{saveBusy ? 'Saving' : 'Save'}</Brass>
                  ) : (
                    <Quiet onClick={() => void savePeople()}>{saveBusy ? 'Saving' : 'Save'}</Quiet>
                  )}
                </div>
                {saveError && <AdminAlert tone="error" live>{saveError}</AdminAlert>}
                {saveSuccess && <AdminAlert tone="success" live>{saveSuccess}</AdminAlert>}
              </form>
            </Step>

            <Step
              n={4}
              title="Practise once a year"
              tone={step(4).tone}
              status={step(4).status}
              current={nextStep === 4}
            >
              <p className="admin-say">
                Once a year, sit with your technical helper and open the private backup with the paper words and the
                key file, into a scratch copy that is thrown away afterward. Never into the live registry. The steps
                are in the successor guide, under "How to restore everything from nothing".
              </p>
              <div className="admin-shelf mt-6">
                {nextStep === 4 ? (
                  <Brass onClick={() => void saveDate('custodyDrillLastRunAt', today())}>We practised today</Brass>
                ) : (
                  <Quiet onClick={() => void saveDate('custodyDrillLastRunAt', today())}>We practised today</Quiet>
                )}
              </div>
              <p className="admin-quiet">This page cannot watch a practice happen. The date is your own word.</p>
            </Step>

            <section className="succ-section">
              <span className="succ-eyebrow">Where to keep things</span>
              <h2>Two places, never together</h2>
              <ul className="succ-rules">
                <li>
                  <strong>The paper.</strong> Two copies of the six words, in two different places, for example a safe
                  at home and a bank box. Never typed, photographed or emailed.
                </li>
                <li>
                  <strong>The folder.</strong> The key file, the private backup and the successor guide, together on a
                  USB drive and in your Google Drive.
                </li>
                <li>
                  <strong>The one rule.</strong> Never keep the paper and the folder in the same place. Whoever holds
                  both holds the whole registry.
                </li>
              </ul>
            </section>

            <section className="succ-section">
              <span className="succ-eyebrow">For whoever comes next</span>
              <h2>The successor guide</h2>
              <p className="admin-say">
                A plain guide for a museum or a family member: what the files are, how to keep them, and how to
                rebuild the registry. Your four lines from step 3 are filled in. Put a copy in the folder.
              </p>
              <div className="admin-shelf mt-6">
                <Quiet onClick={downloadGuide}>Download the guide</Quiet>
              </div>
              <details className="admin-fold mt-4">
                <summary>Read it here</summary>
                <div
                  className={`admin-fold-body ${handbookProseClass}`}
                  // The source is this repository's own settled markdown, run through
                  // successorHandbook.js's own escaping renderer; the only variable
                  // content spliced in is the four fields above, which pass through
                  // that same escaping pass. Nothing here is untrusted third-party HTML.
                  dangerouslySetInnerHTML={{ __html: handbookHtml }}
                />
              </details>
            </section>

            <section className="succ-section">
              <details className="admin-fold">
                <summary>Public files, safe to share</summary>
                <div className="admin-fold-body">
                  <p className="admin-say">
                    <strong>Piece records.</strong> Every public record page, as a zip. Safe in Google Drive. It
                    cannot rebuild the private registry; only the private backup can.
                  </p>
                  <div className="admin-shelf mt-4">
                    <Quiet onClick={() => void downloadRecords()}>{recordsBusy ? 'Preparing' : 'Download piece records'}</Quiet>
                    {config.driveConfigured && (
                      <Quiet onClick={() => void syncRecordsToDrive()}>{driveBusy ? 'Syncing' : 'Sync to Google Drive'}</Quiet>
                    )}
                  </div>
                  {!config.recordsBucketConfigured && <p className="admin-quiet">{RECORDS_BUCKET_REMEDY}</p>}
                  {!config.driveConfigured && <p className="admin-quiet">{DRIVE_REMEDY}</p>}
                  {recordsError && <p className="admin-say">{recordsError}</p>}
                  {driveStatus && <p className="admin-say">{driveStatus}</p>}
                  <p className="admin-say mt-6">
                    <strong>The ledger.</strong> The chained list of every registry event, on the{' '}
                    <Link to="/admin/pieces" className="underline underline-offset-4">plate registry</Link>.
                  </p>
                </div>
              </details>
            </section>

            <div className="succ-section admin-shelf" style={{ justifyContent: 'space-between' }}>
              <p className="admin-quiet" style={{ margin: 0 }}>The private registry is open for this session.</p>
              <Quiet onClick={() => void lock()}>{unlockBusy ? 'Closing' : 'Close it now'}</Quiet>
            </div>
          </>
        )}
      </div>
    </AdminPage>
  );
};

export default Succession;
