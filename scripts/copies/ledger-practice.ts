/**
 * Tries the ledger writer against the real GitHub, with practice pieces only.
 * Run it by hand after a change to plainLedger.js:
 *
 *   npx tsx scripts/copies/ledger-practice.ts adroart/the-ledger
 *
 * Needs `gh` signed in to an account that may write there. It makes a branch
 * called `practice`, works only on that branch, and deletes it at the end. The
 * main branch, where the real ledger lives, is read before and after and must
 * be the same.
 */
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { ledgerStatus, writeLedger } from '../../functions/api/_lib/plainLedger.js';
import { firstChanged, readLedger } from '../../utils/openLedger.ts';

const repository = process.argv[2] ?? '';
if (!/^[\w.-]+\/[\w.-]+$/.test(repository)) throw new Error('Give the repository as owner/name.');
const BRANCH = 'practice';

/** One call through gh, which keeps its own key. */
function gh(path: string, method = 'GET', accept = 'application/vnd.github+json', body?: unknown): Promise<Response> {
  return new Promise((done, fail) => {
    const child = spawn('gh', ['api', '-i', '-X', method, '-H', `Accept: ${accept}`, path, ...(body ? ['--input', '-'] : [])], { stdio: ['pipe', 'pipe', 'ignore'] });
    const parts: Buffer[] = [];
    child.stdout.on('data', (part) => parts.push(part));
    child.on('error', fail);
    child.on('close', () => {
      const [, status, rest] = /^HTTP\/\S+ (\d+)[^\n]*\n(?:[^\r\n]+\r?\n)*\r?\n?([\s\S]*)$/.exec(Buffer.concat(parts).toString('utf8')) ?? [];
      if (!status) fail(new Error(`gh gave no answer for ${method} ${path}`));
      else done(new Response(status === '204' ? null : rest, { status: Number(status) }));
    });
    child.stdin.end(body ? JSON.stringify(body) : '');
  });
}

let refused = 0;
const onPractice = (async (url: string, { method = 'GET', headers, body }: { method?: string; headers: Record<string, string>; body?: string }) => {
  const path = new URL(url).pathname.slice(1);
  const answer = method === 'PUT'
    ? await gh(path, 'PUT', headers.Accept, { ...JSON.parse(body!), branch: BRANCH })
    : await gh(`${path}?ref=${BRANCH}`, 'GET', headers.Accept);
  if (method === 'PUT' && !answer.ok) refused += 1;
  return answer;
}) as never;

/** Only the columns the ledger reads. */
const db = new DatabaseSync(':memory:');
db.exec(`CREATE TABLE keeper_pieces (id, piece_id, edition_number, public_code, plate_status, recovery_code_hash, front_svg_sha256, back_svg_sha256,
    ownership_code_ciphertext, ownership_code_nonce, ownership_code_key_version, backup_status, backup_reference, plate_generated_at, plate_activated_at,
    registered_at, registration_status, lineage_head_hash, lineage_event_count);
  CREATE TABLE artwork_lineage_events (keeper_piece_id, sequence, event_type, event_at, previous_hash, event_hash, public_payload_json);
  CREATE TABLE atlas_source_chains (id, keeper_piece_id, source_system, source_reference, moved_on, source_event_count, source_head_hash);
  CREATE TABLE atlas_source_chain_events (source_chain_id, source_sequence, source_event_id, source_event_type, source_event_at, source_previous_hash, source_event_hash);
  CREATE TABLE short_links (code, destination, created_at, updated_at);`);
const ask = (sql: string, values: string[] = []) => ({
  all: async () => ({ results: db.prepare(sql).all(...values) }),
  first: async () => db.prepare(sql).get(...values) ?? null,
  bind: (...given: string[]) => ask(sql, given),
});
const held = new Map<string, string>();
const env = {
  DB: { prepare: (sql: string) => ask(sql) },
  ARTWORK_REGISTRY_BACKUP: {
    get: async (key: string) => (held.has(key) ? { text: async () => held.get(key) } : null),
    put: async (key: string, value: string) => { held.set(key, value); },
  },
  LEDGER_REPOSITORY: repository, LEDGER_GITHUB_KEY: 'gh-has-it',
};
let events = 0;
const happens = (code: string, type: string) => {
  events += 1;
  db.prepare("INSERT INTO artwork_lineage_events VALUES (?, ?, ?, '2027-02-03T00:00:00Z', null, ?, '{}')").run(code, events, type, `practice${events}`);
};
const register = (code: string) => {
  db.prepare("INSERT INTO keeper_pieces (id, piece_id, public_code, plate_status, registration_status, registered_at) VALUES (?, 'UL-101', ?, 'legacy', 'registered', '2027-01-02T00:00:00Z')").run(code, code);
  happens(code, 'issued');
};
const write = () => writeLedger(env, { fetchImpl: onPractice });
const file = async () => (await gh(`repos/${repository}/contents/ledger.txt?ref=${BRANCH}`, 'GET', 'application/vnd.github.raw+json')).text();

let failed = 0;
const check = (what: string, good: boolean, more: unknown = '') => { if (!good) failed += 1; console.log(good ? 'ok  ' : 'NOT ', what, good ? '' : more); };
const mainHead = async () => (await (await gh(`repos/${repository}/git/ref/heads/main`)).json()).object.sha as string;

const before = await mainHead();
const made = await gh(`repos/${repository}/git/refs`, 'POST', undefined, { ref: `refs/heads/${BRANCH}`, sha: before });
if (!made.ok) throw new Error(`Could not make the ${BRANCH} branch (${made.status}). If one is left from before, look at it first.`);
try {
  register('AR-AAAAAAAA');
  let state = await write();
  check('the first line makes the file', state?.lines === 1 && !state.problem, state);
  happens('AR-AAAAAAAA', 'transferred');
  state = await write();
  check('passing the piece on adds a line', state?.lines === 2 && !state.problem, state);
  await Promise.all([...'BCDEF'].map((letter) => { register(`AR-AAAAAAA${letter}`); return write(); }));
  await write();
  const text = await file();
  check('five at once all get in, none twice', readLedger(text).length === 7, text);
  console.log(`     GitHub turned away ${refused} writes made from an old version`);
  check('the lines join up', await firstChanged(text) === null);
  check('the studio would say every line is written', (await ledgerStatus(env))?.written === true, await ledgerStatus(env));

  const { sha } = await (await gh(`repos/${repository}/contents/ledger.txt?ref=${BRANCH}`)).json();
  await gh(`repos/${repository}/contents/ledger.txt`, 'PUT', undefined, {
    message: 'Practice: somebody changes a line', branch: BRANCH, sha, content: Buffer.from(text.replace('Passed to a new keeper', 'Passed to somebody else')).toString('base64'),
  });
  register('AR-AAAAAAAG');
  state = await write();
  check('a changed line is noticed and nothing is added on top', state?.problem === 'ledger_changed', state);
  console.log(`\nThe file as GitHub kept it:\n\n${text}`);
} finally {
  const gone = await gh(`repos/${repository}/git/refs/heads/${BRANCH}`, 'DELETE');
  check('the practice branch is gone', gone.status === 204, gone.status);
  check('the main branch was not touched', await mainHead() === before);
}
process.exitCode = failed ? 1 : 0;
