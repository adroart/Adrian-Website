/**
 * Keeps the ledger where Cloudflare has no part in it: ledger.txt, a plain
 * text file in a GitHub repository of its own (canon/rulings.md H21;
 * todo/plans/plain-ledger.md).
 *
 * The database decides who may register or pass on a piece. Right after it
 * says yes, the line is written into the file. If GitHub cannot be reached the
 * person is not turned away: the line is still missing from the file, and the
 * next event or visit writes it.
 *
 * Does nothing until LEDGER_REPOSITORY (owner/name) and LEDGER_GITHUB_KEY are
 * set. The key should reach that one repository and nothing else.
 */
import {
  addLines, firstChanged, missingLines, openEntries, readLedger,
} from '../../../utils/openLedger.ts';
import { resolveArtwork } from './artworkCatalog.js';
import { readRegistryRecords } from './registryLedgerExport.js';

const FILE = 'ledger.txt';
const STATE_KEY = 'ledger/state.json';
const DAY = 86400000;
/** A line that has waited this long needs a person to look. */
export const WAITING_DAYS = 2;

const coded = (code) => Object.assign(new Error(code), { code });
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

export const ledgerConfigured = (env) => Boolean(env?.LEDGER_GITHUB_KEY
  && /^[\w.-]+\/[\w.-]+$/.test(env?.LEDGER_REPOSITORY || '') && env?.DB && env?.ARTWORK_REGISTRY_BACKUP);

/* ── the file on GitHub ─────────────────────────────────────────────── */

async function github(env, { method = 'GET', accept = 'application/vnd.github+json', body, fetchImpl }) {
  try {
    return await fetchImpl(`${env.LEDGER_GITHUB_API || 'https://api.github.com'}/repos/${env.LEDGER_REPOSITORY}/contents/${FILE}`, {
      method,
      signal: AbortSignal.timeout(10000),
      headers: {
        Accept: accept, Authorization: `Bearer ${env.LEDGER_GITHUB_KEY}`, 'User-Agent': 'the-ledger', 'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw coded('github_not_reached');
  }
}
const refused = (answer) => coded([401, 403, 404].includes(answer.status) ? 'github_key_refused' : 'github_not_reached');

const toBase64 = (text) => {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
};
const fromBase64 = (value) => new TextDecoder().decode(Uint8Array.from(atob(value.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

/** The file and its version, or an empty one when the repository has none yet. */
export async function readLedgerFile(env, fetchImpl = fetch) {
  const answer = await github(env, { fetchImpl });
  // Also what a wrong key gets. Then the write is refused as well, and that is reported.
  if (answer.status === 404) return { text: '', version: null };
  if (!answer.ok) throw refused(answer);
  const file = await answer.json();
  if (file.encoding === 'base64') return { text: fromBase64(file.content), version: file.sha };
  // Past 1 MB GitHub sends the text only when it is asked for by itself.
  const raw = await github(env, { accept: 'application/vnd.github.raw+json', fetchImpl });
  if (!raw.ok) throw refused(raw);
  return { text: await raw.text(), version: file.sha };
}

/** True when it is in; false when somebody else wrote first and it has to be read again. */
async function putLedgerFile(env, text, version, count, fetchImpl) {
  const answer = await github(env, {
    method: 'PUT', fetchImpl,
    body: { message: count === 1 ? 'One more line' : `${count} more lines`, content: toBase64(text), ...(version ? { sha: version } : {}) },
  });
  if (answer.ok) return true;
  if (answer.status === 409 || answer.status === 422) return false;
  throw refused(answer);
}

/* ── from the registry into the file ────────────────────────────────── */

/** Changes whenever something happened that could be a line. Cheap enough to ask on a visit. */
async function registryStamp(env) {
  const row = await env.DB.prepare(
    `SELECT (SELECT COUNT(*) FROM artwork_lineage_events) || '/' || (SELECT COUNT(*) FROM atlas_source_chain_events)
         || '/' || (SELECT COUNT(*) FROM keeper_pieces WHERE registration_status = 'registered' OR plate_status IN ('active', 'superseded')) AS stamp`,
  ).first();
  let codes = '';
  try {
    codes = (await env.DB.prepare("SELECT COUNT(*) || '/' || COALESCE(MAX(updated_at), '') AS stamp FROM short_links").first()).stamp;
  } catch (error) {
    if (!/no such table/i.test(String(error?.message))) throw error;
  }
  return `${row.stamp}/${codes}`;
}

/** What the registry says should be in the file, each piece with its title. */
export async function ledgerEntries(env) {
  const records = await readRegistryRecords(env);
  const titles = new Map();
  for (const id of new Set(records.filter((r) => r.kind === 'plate').map((r) => r.pieceId))) {
    titles.set(id, (await resolveArtwork(env, id).catch(() => null))?.title);
  }
  const registered = await env.DB.prepare("SELECT id FROM keeper_pieces WHERE registration_status = 'registered'").all();
  return openEntries(records, (id) => titles.get(id), new Set((registered.results || []).map((row) => row.id)));
}

const readState = async (env) => {
  const stored = await env.ARTWORK_REGISTRY_BACKUP.get(STATE_KEY);
  return stored ? JSON.parse(await stored.text()) : null;
};
const saveState = (env, state) => env.ARTWORK_REGISTRY_BACKUP.put(STATE_KEY, JSON.stringify(state), { httpMetadata: { contentType: 'application/json' } });

let lastLook = 0;

/**
 * Writes every line the file does not have yet. Safe to call at any time and
 * from many places at once. Never throws: the person who registered a piece
 * has already been served.
 */
export async function writeLedger(env, { fetchImpl = fetch, wait = pause, now = new Date(), visit = false } = {}) {
  if (!ledgerConfigured(env)) return null;
  // Visits are many: one look a minute is enough to catch what was missed.
  if (visit && now.getTime() - lastLook < 60000) return null;
  lastLook = now.getTime();
  try {
    const before = await readState(env);
    const stamp = await registryStamp(env);
    if (before?.stamp === stamp && !before.problem) return before;
    const entries = await ledgerEntries(env);
    let problem = null;
    let waiting = entries.length;
    let lines = before?.lines ?? 0;
    try {
      for (let turn = 0; ; turn += 1) {
        const { text, version } = await readLedgerFile(env, fetchImpl);
        const missing = missingLines(text, entries);
        waiting = missing.length;
        lines = readLedger(text).length;
        // Someone changed or took out a line. Adding to it would only hide that.
        if (await firstChanged(text) !== null) throw coded('ledger_changed');
        // It had more lines before: this is not the file we know. Asked again
        // first, because GitHub may answer with a moment ago.
        if (lines < (before?.lines ?? 0)) {
          if (turn === 3) throw coded('ledger_got_shorter');
          await wait(1000);
          continue;
        }
        if (!missing.length) break;
        if (await putLedgerFile(env, await addLines(text, missing), version, missing.length, fetchImpl)) {
          lines += missing.length;
          waiting = 0;
          break;
        }
        if (turn === 7) throw coded('github_busy');
        await wait(Math.random() * 300 * (turn + 1));
      }
    } catch (error) {
      problem = error?.code || 'unexpected';
    }
    const state = {
      at: now.toISOString(), lines, waiting, problem,
      // Without the stamp the next visit tries again.
      stamp: problem ? null : stamp,
      since: problem ? before?.since ?? now.toISOString() : null,
      told: problem ? before?.told ?? null : null,
    };
    if (problem && !state.told && (now.getTime() - Date.parse(state.since) >= WAITING_DAYS * DAY || /^ledger_/.test(problem))) {
      if (await tellAdrian(env, state, fetchImpl)) state.told = now.toISOString();
    }
    await saveState(env, state);
    return state;
  } catch {
    return null;
  }
}

async function tellAdrian(env, { problem, waiting }, fetchImpl) {
  if (!env.RESEND_API_KEY) return false;
  const changed = /^ledger_/.test(problem);
  const lines = waiting === 1 ? '1 line is' : `${waiting} lines are`;
  const sent = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: `Adrian Rasmussen Art <${env.RESEND_FROM_EMAIL || 'noreply@adrianrasmussen.com'}>`,
      to: [env.INQUIRY_TO_EMAIL || 'technicianofthesacred@gmail.com'],
      subject: changed ? 'A line in your ledger was changed' : 'Your ledger is waiting for GitHub',
      text: `${changed
        ? 'Someone changed or took out a line in ledger.txt on GitHub. The website has stopped writing in it until that is put right. GitHub keeps every earlier version, so nothing is lost.'
        : `${lines} waiting to be written into ledger.txt on GitHub. ${problem === 'github_key_refused' ? 'GitHub no longer accepts the website\'s key.' : 'GitHub could not be reached.'} The lines are safe on the website, and it keeps trying.`
      }\n\nhttps://github.com/${env.LEDGER_REPOSITORY}/commits/HEAD/${FILE}\n`,
    }),
  }).catch(() => null);
  return Boolean(sent?.ok);
}

/** For the studio: is every line in the file? */
export async function ledgerStatus(env) {
  if (!ledgerConfigured(env)) return null;
  try {
    const state = await readState(env);
    return { lines: state?.lines ?? 0, waiting: state?.waiting ?? 0, problem: state?.problem ?? null, written: Boolean(state) && state.stamp === await registryStamp(env) };
  } catch {
    return { lines: 0, waiting: 0, problem: 'unexpected', written: false };
  }
}

/** The file as it stands, for the copies. Made fresh when there is none on GitHub yet. */
export async function currentLedger(env, fetchImpl = fetch) {
  const text = ledgerConfigured(env) ? (await readLedgerFile(env, fetchImpl)).text : '';
  return text || addLines('', missingLines('', await ledgerEntries(env)));
}
