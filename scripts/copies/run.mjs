#!/usr/bin/env node
/**
 * The safe copy: everything the project is, taken out of Cloudflare and put in
 * places Cloudflare has no part in. GitHub starts it once a day to look
 * (.github/workflows/safe-copies.yml); when nothing changed, nothing is written.
 * It can also be run by hand:
 *
 *   npm run copies -- --folder /Volumes/Disk/adrian-rasmussen
 *
 * What it asks for (environment):
 *   COPIES_SOURCE        the site, https://adrianrasmussen.com unless set
 *   COPIES_SERVICE_KEY   the same value as on the site
 *   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_DRIVE_REFRESH_TOKEN   for Drive
 *   COPIES_GIT_DIR       a checkout of the private repository that is the second place
 *   COPIES_SHARED_GIT_DIR  a checkout of the repository that may be shared one day (optional)
 *   COPIES_CODE_FILE     the site's code as one file, and COPIES_CODE_TAG its commit
 *   RESEND_API_KEY, COPIES_WARN_TO   who to write to when something fails
 *
 * This runs in a PUBLIC repository, so its log is public: it prints counts and
 * short codes, never a name, a file name or a row.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { wordsFromMandala } from '../../functions/api/_lib/mandalaWords.js';
import { lockedHeader } from '../../utils/wholeCopy.ts';
import { parseLedgerJsonl, verifyLedgerFile } from '../../utils/registryLedger.ts';
import { datesToKeep, openPath, settleGone } from './keep.mjs';
import { drivePlace, folderPlace, safePath, SHAREABLE } from './places.mjs';
import { LASTING_LINE, LASTING_SINCE } from '../../data/v2/lastingLine.ts';
import { plainFolder, readStoredZip, webPicture, webPicturePath, wordsInRecords, wordsPage, PICTURE_STYLE } from './plain-folder.mjs';

const MANDALA_WALL = 'https://mandalacodes.com/api/wall';

const sha = (value) => createHash('sha256').update(value).digest('hex');
const code = (error) => (/^[a-z][a-z0-9_]*$/.test(error?.message || '') ? error.message : 'unexpected');
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

export function siteSource({ base, key, fetchImpl = fetch, wait = pause }) {
  async function ask(path, options = {}) {
    for (let turn = 0; ; turn += 1) {
      let answer = null;
      try { answer = await fetchImpl(new URL(path, base), { ...options, signal: AbortSignal.timeout(300000) }); } catch { /* not reached */ }
      if (answer?.ok) return answer;
      if (turn === 3 || (answer && answer.status < 500 && answer.status !== 429)) {
        const said = await answer?.json().catch(() => null);
        throw new Error(/^[a-z_]+$/.test(said?.error || '') ? said.error : answer ? `site_said_${answer.status}` : 'site_not_reached');
      }
      await wait(3000 * 2 ** turn);
    }
  }
  const locked = (path, options = {}) => ask(`/api/copies/${path}`, { ...options, headers: { 'X-Copies-Key': key, ...options.headers } });
  const bytes = async (answer) => Buffer.from(await answer.arrayBuffer());
  return {
    async database() {
      const answer = await locked('database');
      return { bytes: await bytes(answer), contents: answer.headers.get('X-Copy-Contents') };
    },
    ledger: async () => (await locked('ledger')).text(),
    openLedger: async () => (await locked('open-ledger')).text(),
    records: async () => bytes(await locked('records')),
    file: async (bucket, name) => bytes(await locked(`file?${new URLSearchParams({ bucket, key: name })}`)),
    async files(bucket) {
      const all = [];
      let cursor = '';
      do {
        const page = await (await locked(`files?${new URLSearchParams({ bucket, ...(cursor ? { cursor } : {}) })}`)).json();
        all.push(...page.files);
        cursor = page.cursor || '';
      } while (cursor);
      return all;
    },
    /** Words at the fires and walls, and garden answers that shine. */
    async words() {
      const all = [];
      for (const kind of ['posts', 'answers']) {
        let after = '';
        do {
          const page = await (await locked(`words?${new URLSearchParams({ kind, ...(after ? { after } : {}) })}`)).json();
          all.push(...page.words);
          after = page.next || '';
        } while (after);
      }
      return all;
    },
    /**
     * Words left on Mandala Codes, from its public wall. It says itself since when
     * its visitors are told that words last (lastingSince); null is not yet.
     */
    async mandalaWords() {
      const all = [];
      let after = '';
      do {
        const page = await (await ask(`${MANDALA_WALL}${after ? `?${new URLSearchParams({ after })}` : ''}`)).json();
        if (page?.ok !== true || !Array.isArray(page.intentions) || page.lastingSince === undefined) throw new Error('mandala_wall_not_understood');
        if (!page.lastingSince) return [];
        const since = Date.parse(page.lastingSince);
        const known = page.intentions.map(wordsFromMandala).filter(Boolean);
        const told = known.filter(({ post }) => Date.parse(post.createdAt) >= since);
        all.push(...told.map(({ pieceId, post }) => ({ code: null, work: pieceId, on: post.createdAt, words: post.body })));
        // Newest first: once one is older, the rest are too.
        after = told.length < known.length ? '' : page.next || '';
      } while (after);
      return all;
    },
    /** What any visitor can read. Null when there is none. */
    async open(path) { try { return await (await ask(path)).text(); } catch { return null; } },
    receipt: (body) => locked('receipt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  };
}

/**
 * One look. `places` are copied to independently: one that fails does not stop
 * the others, and a part that fails leaves the copy that was there. `told` is the
 * line people read before they share words, `since` the moment they began to;
 * while either is empty, no page of words is made.
 */
export async function safeCopy({
  source, places, dist = null, now = new Date(), codeFile = null, minutes = 150, workers = 6, log = console.log, told = LASTING_LINE, since = LASTING_SINCE,
}) {
  const today = now.toISOString().slice(0, 10);
  const stopAt = Date.now() + minutes * 60000;
  const problems = [];
  const broken = new Set();
  const seen = new Set();
  const waiting = new Map(places.map((p) => [p.name, 0]));
  const trouble = (what, error) => { problems.push({ what, why: code(error) }); log(`problem  ${what}: ${code(error)}`); };

  /** Put one thing wherever it is missing or old. `read` is only called when somebody needs it. */
  async function keep(path, tag, read, size = 0) {
    seen.add(path);
    const needy = places.filter((p) => !broken.has(p.name) && p.wants(path, size) && p.files[path]?.tag !== tag);
    if (!needy.length) return;
    if (Date.now() > stopAt) { needy.forEach((p) => waiting.set(p.name, waiting.get(p.name) + 1)); return; }
    const bytes = await read();
    for (const place of needy) {
      try { await place.put(path, bytes, { tag, size: bytes.length }); } catch (error) {
        if (!broken.has(place.name)) trouble(place.name, error);
        broken.add(place.name);
      }
    }
  }
  async function each(list, work) {
    const queue = [...list];
    let failed = null;
    let count = 0;
    await Promise.all(Array.from({ length: workers }, async () => {
      while (queue.length) {
        const item = queue.shift();
        try { await work(item); } catch (error) { failed ??= error; count += 1; }
      }
    }));
    if (failed) { log(`${count} of ${list.length} failed`); throw failed; }
  }
  async function part(what, work) {
    try { await work(); log(`done     ${what}`); return true; } catch (error) { trouble(what, error); return false; }
  }

  // The irreplaceable things first, in case there is no time for all of it.
  await part('the database', async () => {
    const { bytes, contents } = await source.database();
    if (lockedHeader(bytes).header.what !== 'database') throw new Error('not_a_database_copy');
    const newest = (place) => Object.keys(place.files).filter((p) => p.startsWith('private/database/')).sort().at(-1);
    // Locked twice, the same thing looks different, so what is inside is compared by its mark.
    const known = (place) => contents && place.files[newest(place)]?.tag === contents;
    if (places.some((p) => p.wants('private/database/') && !known(p))) {
      await keep(`private/database/${today}.locked`, contents || sha(bytes), async () => bytes, bytes.length);
    }
  });

  let ledger = null;
  await part('the ledger', async () => {
    const text = await source.ledger();
    const file = parseLedgerJsonl(text);
    if (!(await verifyLedgerFile(file)).ok) throw new Error('ledger_does_not_verify');
    // The registry only grows. A shorter ledger is a fault, so the longer one stays.
    for (const place of places) {
      const held = place.files['registry-ledger.jsonl']?.lines ?? 0;
      if (file.lines.length < held) throw new Error('ledger_got_shorter');
    }
    ledger = file;
    // Its first line says when it was asked for, which is not a change.
    await keep('registry-ledger.jsonl', file.header.headHash ?? 'empty', async () => Buffer.from(text));
    for (const place of places) if (place.files['registry-ledger.jsonl']) place.files['registry-ledger.jsonl'].lines = file.lines.length;
  });

  const whole = new Map();
  const records = [];
  whole.set('records/', await part('the piece records', async () => {
    for (const file of readStoredZip(await source.records())) {
      await keep(file.name, sha(file.bytes), async () => file.bytes);
      if (/^records\/AR-[^/]+\.html$/.test(file.name)) records.push(file.bytes.toString('utf8'));
    }
  }));
  // Nobody's words go where they can't come back from before people are told so (G80).
  if (told && since && whole.get('records/')) {
    await part('the words people shared', async () => {
      const { FULL_ARCHIVE } = await import('../../data/mockData.ts');
      const titles = new Map(FULL_ARCHIVE.map((work) => [work.id, work.title]));
      const all = [...wordsInRecords(records), ...await source.words(), ...await source.mandalaWords()];
      const words = Buffer.from(wordsPage(all, { since, titleOf: (id) => titles.get(id) }));
      await keep('the-words.html', sha(words), async () => words);
    });
  }

  whole.set('private/files/', await part('the private files', async () => {
    await each(await source.files('private'), (f) => keep(
      `private/files/${sha(f.key).slice(0, 32)}.locked`, f.etag, () => source.file('private', f.key), f.size,
    ));
  }));

  const pictures = [];
  const index = {};
  for (const group of ['music', 'media']) {
    whole.set(`${group}/`, await part(group === 'media' ? 'the pictures and films' : 'the songs', async () => {
      const taken = new Set();
      const list = (await source.files(group)).map((f) => {
        let path = openPath(group, f);
        // Two names that differ only in capitals are one file on a Mac.
        if (taken.has(path.toLowerCase())) path = path.replace(/(\.[^./]+)?$/, `-${sha(f.key).slice(0, 6)}$1`);
        taken.add(path.toLowerCase());
        if (!safePath(path)) throw new Error('unsafe_path');
        index[path] = { bucket: group, key: f.key, type: f.type };
        return { ...f, path };
      });
      await each(list, async (f) => {
        // One download serves both the original and the smaller picture for the plain site.
        let original = null;
        const read = () => (original ??= source.file(group, f.key));
        await keep(f.path, f.etag, read, f.size);
        if (group === 'media' && f.key.startsWith('image/')) {
          pictures.push(f.key);
          const page = webPicturePath(f.key);
          if (safePath(page)) await keep(page, `${PICTURE_STYLE}:${f.etag}`, async () => webPicture(await read()));
        } else if (f.size < 25e6) {
          await keep(group === 'music' ? `site/audio/${f.key}` : `site/media/${f.key}`, f.etag, read, f.size);
        }
      });
    }));
  }
  await part('the list of file names', () => {
    const text = JSON.stringify(index, null, 1);
    return keep('file-names.json', sha(text), async () => Buffer.from(text));
  });

  whole.set('site/', await part('the plain folder', async () => {
    if (!dist || !ledger) throw new Error(dist ? 'no_ledger' : 'site_not_built');
    const { files, missing } = await plainFolder({ dist, ledger, openLedger: await source.openLedger(), pictures, open: source.open, today });
    for (const path of missing) seen.add(path); // could not be read now: the older one stays
    await each(files, ({ path, bytes, sameAs }) => keep(path, sha(sameAs ?? bytes), async () => bytes, bytes.length));
  }) && whole.get('media/') && whole.get('music/'));

  if (codeFile && existsSync(codeFile.path)) {
    await part('the code', () => keep('code/adrian-website-code.tar.gz', codeFile.tag, async () => readFileSync(codeFile.path)));
  }

  // Letting go, only for groups that were read completely.
  for (const place of places) {
    if (broken.has(place.name)) continue;
    try {
      const dated = Object.keys(place.files).filter((p) => p.startsWith('private/database/'));
      const day = (path) => path.slice('private/database/'.length, -'.locked'.length);
      const keepDates = datesToKeep(dated.map(day), today);
      const leaving = dated.filter((path) => !keepDates.has(day(path)));
      for (const [prefix, complete] of whole) {
        if (!complete) continue;
        if (prefix === 'site/') leaving.push(...Object.keys(place.files).filter((p) => p.startsWith(prefix) && !seen.has(p)));
        else {
          const { remove, alarm } = settleGone(place.files, prefix, seen, today);
          if (alarm) trouble(`${place.name}, ${prefix}`, new Error('many_files_vanished'));
          leaving.push(...remove);
        }
      }
      for (const path of leaving) await place.remove(path);
      await place.finish();
    } catch (error) {
      trouble(place.name, error);
      broken.add(place.name);
    }
  }

  const report = {
    ok: problems.length === 0,
    places: places.map((p) => ({ name: p.name, ok: !broken.has(p.name), files: Object.keys(p.files).length, waiting: waiting.get(p.name) })),
    problems,
  };
  for (const p of report.places) log(`${p.ok ? 'safe    ' : 'FAILED  '} ${p.name}: ${p.files} files${p.waiting ? `, ${p.waiting} still to come` : ''}`);
  return report;
}

const WHY = {
  site_not_reached: 'the website could not be reached',
  unauthorized: 'the website did not accept the job\'s key (COPIES_SERVICE_KEY is different in the two places)',
  site_said_404: 'the website does not know this job yet (COPIES_SERVICE_KEY is not set there)',
  copy_key_not_configured: 'the website has no key to lock the copy with (REGISTRY_RECOVERY_EXPORT_KEY)',
  drive_sign_in_failed: 'Google Drive no longer lets the job in. It has to be connected again',
  drive_is_full: 'Google Drive is full',
  ledger_does_not_verify: 'the ledger did not pass its own check, so the older one was kept',
  ledger_got_shorter: 'the ledger has fewer entries than before, so the older one was kept',
  many_files_vanished: 'many files disappeared from the website at once, so nothing was removed from the copy',
  second_place_not_set_up: 'the second place is not set up yet',
  shared_place_not_reached: 'its GitHub repository could not be opened',
  record_not_readable: 'the words could not be read out of a piece record, so the older page was kept',
  mandala_wall_not_understood: 'the wall on Mandala Codes answered in a way the job does not know, so the older page was kept',
  drive_not_set_up: 'Google Drive is not connected yet',
};

export function warningEmail(problems, link) {
  return {
    subject: 'A safe copy of your website did not finish',
    text: `The last copy had a problem. Older copies are still where they were.\n\n${
      problems.map((p) => `- ${p.what[0].toUpperCase()}${p.what.slice(1)}: ${WHY[p.why] ?? p.why.replaceAll('_', ' ')}.`).join('\n')
    }\n\nIt tries again tomorrow by itself. If this email keeps coming, ask Claude to look at "Safe copies".\n${link ? `\n${link}\n` : ''}`,
  };
}

async function main() {
  const env = process.env;
  const args = process.argv.slice(2);
  const folder = args[0] === '--folder' ? args[1] : null;
  if (args.length && !folder) throw new Error('Use: npm run copies [-- --folder <folder>]');
  if (!env.COPIES_SERVICE_KEY) throw new Error('COPIES_SERVICE_KEY is not set.');
  const source = siteSource({ base: env.COPIES_SOURCE || 'https://adrianrasmussen.com', key: env.COPIES_SERVICE_KEY });
  const places = [];
  const early = [];
  if (folder) places.push(folderPlace({ dir: folder, name: 'This folder' }));
  else {
    try {
      if (!env.GOOGLE_DRIVE_REFRESH_TOKEN) throw new Error('drive_not_set_up');
      places.push(await drivePlace({ env }));
    } catch (error) { early.push({ what: 'Google Drive', why: code(error) }); }
    // GitHub refuses files over 100 MB, and already has the code. The full size
    // pictures are in Drive only; the ones the plain site shows are in both.
    if (env.COPIES_GIT_DIR && existsSync(env.COPIES_GIT_DIR)) {
      places.push(folderPlace({ dir: env.COPIES_GIT_DIR, name: 'Private GitHub copy', skip: ['media/', 'code/'], maxBytes: 95e6, git: {} }));
    } else early.push({ what: 'the second place', why: 'second_place_not_set_up' });
    // Optional, and only a problem when it was asked for and is not there.
    if (env.COPIES_SHARED_GIT_DIR) {
      if (existsSync(env.COPIES_SHARED_GIT_DIR)) {
        places.push(folderPlace({ dir: env.COPIES_SHARED_GIT_DIR, name: 'Shareable GitHub copy', only: SHAREABLE, maxBytes: 95e6, git: {} }));
      } else early.push({ what: 'the shareable copy', why: 'shared_place_not_reached' });
    }
  }
  const report = places.length ? await safeCopy({
    source, places, dist: existsSync('dist/index.html') ? 'dist' : null,
    codeFile: env.COPIES_CODE_FILE ? { path: env.COPIES_CODE_FILE, tag: env.COPIES_CODE_TAG || 'unknown' } : null,
  }) : { ok: false, places: [], problems: [] };
  report.problems.unshift(...early);
  report.ok = report.problems.length === 0;
  if (!folder) await source.receipt(report).catch(() => console.log('the site could not be told'));
  if (report.ok) return;
  if (env.RESEND_API_KEY && env.COPIES_WARN_TO) {
    const link = env.GITHUB_RUN_ID ? `https://github.com/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}` : '';
    const sent = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'Adrian Rasmussen Art <noreply@adrianrasmussen.com>', to: [env.COPIES_WARN_TO], ...warningEmail(report.problems, link) }),
    }).catch(() => null);
    console.log(sent?.ok ? 'warning sent' : 'the warning email could not be sent');
  }
  process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
