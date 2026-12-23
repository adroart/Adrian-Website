/**
 * The handover file, made each night and whenever Adrian asks for it.
 *
 * Its key is made in his browser with the cards (components/admin/HandoverCards.tsx).
 * The site keeps the key only to lock tomorrow's file, itself locked with the
 * registry recovery key, in a place the nightly job never lists. The cards'
 * words never come here.
 */
import { handoverOf } from '../../../utils/handover.ts';
import { fromBase64, lockDatabase, lockFile, openFile, readWholeCopy, toBase64 } from '../../../utils/wholeCopy.ts';
import { bucketFor, copyKey } from './safeCopies.js';

const AT = 'safe-copies/handover.json';
const coded = (code) => Object.assign(new Error(code), { code });

async function stored(env) {
  const object = await bucketFor(env, 'private').bucket.get(AT);
  return object ? JSON.parse(await object.text()) : null;
}

/** What the studio may show: which cards are in use, never the key. */
export async function handoverStatus(env) {
  const now = await stored(env);
  return now && { keyId: now.keyId, count: now.count, needed: now.needed, madeAt: now.madeAt };
}

export async function saveHandoverKey(env, body, now = new Date()) {
  const { key, keyId, count, needed } = body ?? {};
  let length = 0;
  try { length = fromBase64(key).length; } catch { /* not a key */ }
  if (length !== 32 || !/^cards-[a-z0-9-]{1,40}$/.test(keyId || '')
    || ![count, needed].every(Number.isInteger) || needed < 2 || count <= needed || count > 9) throw coded('handover_key_invalid');
  const sealed = await lockFile({ key: keyId, type: 'handover-key', bytes: fromBase64(key) }, copyKey(env));
  const before = await stored(env);
  await bucketFor(env, 'private').bucket.put(AT, JSON.stringify({
    keyId, count, needed, madeAt: now.toISOString(), sealed: toBase64(sealed),
    // Older sets still open the files of their own time, so it helps to know they existed.
    earlier: before ? [...(before.earlier ?? []), { keyId: before.keyId, count: before.count, needed: before.needed, madeAt: before.madeAt }].slice(-20) : [],
  }), { httpMetadata: { contentType: 'application/json' } });
  return handoverStatus(env);
}

export async function lockedHandover(env) {
  if (!env?.DB) throw coded('db_not_configured');
  const now = await stored(env);
  if (!now) throw coded('handover_not_made');
  const { bytes } = await openFile(fromBase64(now.sealed), copyKey(env));
  return lockDatabase(handoverOf(await readWholeCopy(env.DB)), { key: toBase64(bytes), keyId: now.keyId });
}
