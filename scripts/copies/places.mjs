/**
 * The places a copy is kept. Each one remembers, in its own state.json, what it
 * holds and which version, so only what changed is moved.
 *
 *   folderPlace  a plain folder: a disk, or a private git repository's checkout
 *   drivePlace   a folder in Google Drive
 *
 * A place has: name, wants(path, size), files, put(path, bytes, entry),
 * remove(path), finish(). `files` maps a path to { tag, size, gone? }.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import {
  buildManagedMediaUpdate, buildManagedMultipartCreate, buildTokenRequest,
} from '../../functions/api/_lib/driveSync.js';

export const STATE = 'state.json';

/** A path that stays inside the folder on every computer. */
export function safePath(path) {
  return typeof path === 'string' && path.length > 0 && path.length < 900 && !/[\0-\x1f\\:*?"<>|]/.test(path)
    && !path.startsWith('/') && path.split('/').every((part) => part && part !== '.' && part !== '..' && !/[. ]$/.test(part));
}

/**
 * The part that may be shared one day: Adrian's own work, the open ledger, and beside
 * it the words people shared, without names (canon/rulings.md G80). A list of what goes in, so anything new stays out until someone adds it here.
 * A repository made public shows its whole past, so nothing private or locked
 * may ever be put in this one, not even for a day. That rules out the
 * registry's own ledger, whose lines carry each Ownership Code sealed: a sealed
 * thing in public can be tried on forever. ledger.txt is the open one.
 */
export const SHAREABLE = [
  'START-HERE.html', 'ledger.txt', 'the-ledger.html', 'the-words.html', 'successors-handbook.html',
  'the-works/', 'the-writings/', 'site/',
];
/**
 * Of the site's own answers, only these. The others can show names and towns,
 * which people may take back on the site and could not take back from a copy.
 * The piece records can show a town too, so they are not in the list above
 * either: the words in them go in by themselves, as the-words.html.
 */
const SHAREABLE_ANSWERS = ['site/api/originals/', 'site/api/poems/', 'site/api/book/', 'site/api/lineage/'];

export function folderPlace({ dir, name = 'folder', skip = [], only = null, maxBytes = Infinity, git = null }) {
  const belongs = (path) => !skip.some((prefix) => path.startsWith(prefix))
    && (only !== SHAREABLE || !path.startsWith('site/api/') || SHAREABLE_ANSWERS.some((entry) => path.startsWith(entry)))
    && (!only || only.some((entry) => (entry.endsWith('/') ? path.startsWith(entry) : path === entry)));
  const root = resolve(dir);
  const at = (path) => {
    if (!safePath(path)) throw new Error('unsafe_path');
    const full = resolve(root, path);
    if (!full.startsWith(root + sep)) throw new Error('unsafe_path');
    return full;
  };
  mkdirSync(root, { recursive: true });
  let files = {};
  try { files = JSON.parse(readFileSync(join(root, STATE), 'utf8')).files ?? {}; } catch { /* a new folder */ }
  // Someone may have deleted a file by hand. Then it is not here, whatever state.json says.
  for (const path of Object.keys(files)) if (!safePath(path) || !existsSync(at(path))) delete files[path];
  const run = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return {
    name,
    files,
    wants: (path, size = 0) => size <= maxBytes && belongs(path),
    async put(path, bytes, entry) {
      if (!belongs(path)) throw new Error('not_for_this_place');
      const full = at(path);
      mkdirSync(dirname(full), { recursive: true });
      // Whole or not at all: a job stopped halfway must not leave half a file.
      writeFileSync(`${full}.part`, bytes);
      renameSync(`${full}.part`, full);
      files[path] = entry;
    },
    async remove(path) {
      rmSync(at(path), { force: true });
      delete files[path];
    },
    async read(path) { return existsSync(at(path)) ? readFileSync(at(path)) : null; },
    async save() { writeFileSync(join(root, STATE), JSON.stringify({ version: 1, files }, null, 1)); },
    async finish() {
      await this.save();
      if (!git || !run('status', '--porcelain')) return; // nothing changed, nothing to send
      // One commit, replaced each time. The dated database copies are the
      // history; a git history would keep what someone asked Adrian to erase.
      run('checkout', '-q', '--orphan', 'new-copy');
      run('add', '-A');
      run('-c', 'user.name=Safe copies', '-c', 'user.email=copies@invalid', 'commit', '-q', '-m', `Safe copy ${new Date().toISOString().slice(0, 10)}`);
      run('push', '-q', '--force', git.remote ?? 'origin', `HEAD:${git.branch ?? 'main'}`);
    },
  };
}

const FOLDER = 'application/vnd.google-apps.folder';
const FILES = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/**
 * Google Drive, with the narrow drive.file permission: the job sees only what
 * it made itself, so it makes its own folder and never touches anything else.
 */
export async function drivePlace({
  env, folderName = 'Adrian Rasmussen, safe copy', name = 'Google Drive', skip = [], fetchImpl = fetch, wait = pause,
}) {
  let token = null;
  let tokenAt = 0;
  async function bearer() {
    if (!token || Date.now() - tokenAt > 40 * 60000) {
      const ask = buildTokenRequest(env);
      const answer = await fetchImpl(ask.url, {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: ask.body,
      });
      token = answer.ok ? (await answer.json()).access_token : null;
      if (!token) throw new Error('drive_sign_in_failed');
      tokenAt = Date.now();
    }
    return { Authorization: `Bearer ${token}` };
  }
  async function call(url, options = {}) {
    for (let turn = 0; ; turn += 1) {
      const answer = await fetchImpl(url, { ...options, headers: { ...await bearer(), ...options.headers } });
      if (answer.ok) return answer;
      const later = answer.status === 429 || answer.status >= 500
        || (answer.status === 403 && /rateLimit/i.test(await answer.clone().text()));
      if (!later || turn === 4) {
        const full = answer.status === 403 && /storageQuota/i.test(await answer.text());
        throw new Error(full ? 'drive_is_full' : `drive_refused_${answer.status}`);
      }
      await wait(1000 * 2 ** turn);
    }
  }

  const items = [];
  let page = '';
  do {
    const query = new URLSearchParams({ q: 'trashed = false', pageSize: '1000', fields: 'nextPageToken,files(id,name,mimeType,parents)' });
    if (page) query.set('pageToken', page);
    const answer = await (await call(`${FILES}?${query}`)).json();
    items.push(...(answer.files ?? []));
    page = answer.nextPageToken || '';
  } while (page);

  const makeFolder = async (title, parent) => (await (await call(`${FILES}?fields=id`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: title, mimeType: FOLDER, ...(parent ? { parents: [parent] } : {}) }),
  })).json()).id;

  const ours = new Set(items.map((i) => i.id));
  const root = items.find((i) => i.mimeType === FOLDER && i.name === folderName && !(i.parents ?? []).some((p) => ours.has(p)))?.id
    ?? await makeFolder(folderName);
  const folders = new Map([['', Promise.resolve(root)]]);
  const ids = new Map();
  (function walk(parent, prefix) {
    for (const item of items.filter((i) => i.parents?.includes(parent))) {
      const path = prefix + item.name;
      if (item.mimeType !== FOLDER) ids.set(path, item.id);
      else if (!folders.has(path)) { folders.set(path, Promise.resolve(item.id)); walk(item.id, `${path}/`); }
    }
  }(root, ''));

  const folderFor = (path) => {
    if (!folders.has(path)) {
      const cut = path.lastIndexOf('/');
      folders.set(path, folderFor(cut < 0 ? '' : path.slice(0, cut)).then((parent) => makeFolder(path.slice(cut + 1), parent)));
    }
    return folders.get(path);
  };

  async function upload(path, bytes) {
    const cut = path.lastIndexOf('/');
    const title = path.slice(cut + 1);
    const id = ids.get(path);
    const parent = id ? null : await folderFor(cut < 0 ? '' : path.slice(0, cut));
    const type = 'application/octet-stream';
    if (bytes.length > 5e6) {
      // Google asks for large files to be announced first, then sent.
      const opened = await call(`${UPLOAD}${id ? `/${encodeURIComponent(id)}` : ''}?uploadType=resumable&fields=id`, {
        method: id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Upload-Content-Type': type, 'X-Upload-Content-Length': String(bytes.length) },
        body: JSON.stringify(id ? {} : { name: title, parents: [parent] }),
      });
      const sent = await call(opened.headers.get('Location'), { method: 'PUT', headers: { 'Content-Type': type }, body: bytes });
      ids.set(path, (await sent.json()).id ?? id);
      return;
    }
    const operation = id
      ? buildManagedMediaUpdate(id, type, bytes)
      : buildManagedMultipartCreate({ GOOGLE_DRIVE_FOLDER_ID: parent }, title, type, new Uint8Array(bytes));
    const sent = await call(operation.url, {
      method: operation.method, headers: { 'Content-Type': operation.contentType }, body: operation.body,
    });
    ids.set(path, (await sent.json()).id ?? id);
  }

  const read = async (path) => (ids.has(path)
    ? Buffer.from(await (await call(`${FILES}/${encodeURIComponent(ids.get(path))}?alt=media`)).arrayBuffer()) : null);
  let files = {};
  try { files = JSON.parse(String(await read(STATE))).files ?? {}; } catch { /* a new folder */ }
  for (const path of Object.keys(files)) if (!ids.has(path)) delete files[path];

  return {
    name,
    files,
    wants: (path) => !skip.some((prefix) => path.startsWith(prefix)),
    read,
    async put(path, bytes, entry) {
      if (!safePath(path)) throw new Error('unsafe_path');
      await upload(path, bytes);
      files[path] = entry;
    },
    async remove(path) {
      // Into Drive's trash, where it stays another 30 days.
      if (ids.has(path)) {
        await call(`${FILES}/${encodeURIComponent(ids.get(path))}`, {
          method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{"trashed":true}',
        });
      }
      ids.delete(path);
      delete files[path];
    },
    async save() { await upload(STATE, Buffer.from(JSON.stringify({ version: 1, files }))); },
    async finish() { await this.save(); },
  };
}
