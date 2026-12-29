/**
 * Where the works Adrian adds in Studio are kept (utils/addedWorks.ts says what
 * they are): one list, added-works/index.json, and each photograph in a few
 * sizes under added-works/photo/<id>/. Both sit in ARTWORK_REGISTRY_BACKUP, which
 * the daily safe copies already take out of Cloudflare. No table, no migration.
 *
 * The photographs of the list are public through /api/added-works/photo; the
 * file as he uploaded it is kept beside them and never served.
 */
import { setAddedWorks } from '../../../data/mockData.ts';
import { ADDED_PHOTO_WIDTHS, isAddedPhotoId } from '../../../utils/addedWorks.ts';
import { readR2JsonIndex, updateR2JsonIndex } from './r2JsonIndex.js';

const INDEX = 'added-works/index.json';
/** How long a running function trusts the list it read. */
const FRESH_MS = 60_000;
/** A slow store must not hold up a visitor: the catalogue as built is a complete site. */
export const PATIENCE_MS = 1500;

export const photoKey = (id, name) => `added-works/photo/${id}/${name}`;

export async function readAddedWorks(env) {
  return (await readR2JsonIndex(env.ARTWORK_REGISTRY_BACKUP, INDEX)).entries;
}

export async function updateAddedWorks(env, update) {
  let after = [];
  await updateR2JsonIndex(env.ARTWORK_REGISTRY_BACKUP, INDEX, (entries) => { after = update(entries); return after; });
  use(after);
  return after;
}

export const shownWorks = (entries) => entries.filter((work) => work?.shown === true);

let readAt = 0;

function use(entries) {
  setAddedWorks(shownWorks(entries));
  readAt = Date.now();
}

/**
 * Bring this function's catalogue up to date. Waits only the first time, or
 * when `now` is asked for (a Studio change, which must know a work shown a
 * moment ago); otherwise the reading goes on behind the answer. Each request
 * does its own reading: Cloudflare does not let one wait on another's.
 */
export async function syncAddedWorks(env, { now = false, waitUntil } = {}) {
  if (!env?.ARTWORK_REGISTRY_BACKUP) return;
  if (!now && Date.now() - readAt < FRESH_MS) return;
  const known = readAt > 0;
  // Asked now, so the next requests need not; a failed reading is asked again in a few seconds.
  if (known) readAt = Date.now();
  const reading = readAddedWorks(env).then(use).catch(() => { readAt = Date.now() - FRESH_MS + 5000; });
  if (known && !now && waitUntil) { waitUntil(reading); return; }
  let timer;
  await Promise.race([reading, new Promise((resolve) => { timer = setTimeout(resolve, PATIENCE_MS); })]);
  clearTimeout(timer);
}

/** Only for tests: forget what was read. */
export function forgetAddedWorks() {
  readAt = 0;
  setAddedWorks([]);
}

/** True when every size of a photograph is stored, so a page can never show a gap. */
export async function photoComplete(env, id) {
  if (!isAddedPhotoId(id)) return false;
  const found = await Promise.all(ADDED_PHOTO_WIDTHS.map((w) => env.ARTWORK_REGISTRY_BACKUP.head(photoKey(id, `${w}.jpg`))));
  return found.every(Boolean);
}
