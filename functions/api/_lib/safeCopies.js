/**
 * What leaves Cloudflare every day (canon/system/permanence.md).
 *
 * The daily job (scripts/copies/run.mjs, started by GitHub) asks for these
 * through /api/copies/*. Anything private is locked here, before it leaves, so
 * neither GitHub nor Google ever holds it in the clear, and the job itself
 * never has the key.
 */
import { lockDatabase, lockFile, readWholeCopy } from '../../../utils/wholeCopy.ts';

/**
 * Every bucket the site has. `open` ones are already public on the website.
 * tests/whole-copy.test.ts fails when wrangler.toml gains one that is missing here.
 */
export const COPIED_BUCKETS = {
  private: { binding: 'ARTWORK_REGISTRY_BACKUP', open: false },
  media: { binding: 'MEDIA_BUCKET', open: true },
  music: { binding: 'MUSIC_BUCKET', open: true },
};

const RECEIPT_KEY = 'safe-copies/last.json';
const WARNED_KEY = 'safe-copies/warned.json';
const DAY = 86400000;
/** Two missed nights are bad luck; the third is a stopped job. */
export const SILENCE_DAYS = 3;

function coded(code) { return Object.assign(new Error(code), { code }); }

export function copyKey(env) {
  const key = env?.REGISTRY_RECOVERY_EXPORT_KEY;
  const keyId = env?.REGISTRY_RECOVERY_EXPORT_KEY_ID;
  if (!key || !keyId) throw coded('copy_key_not_configured');
  return { key, keyId };
}

export function bucketFor(env, name) {
  const spec = Object.hasOwn(COPIED_BUCKETS, name) ? COPIED_BUCKETS[name] : null;
  if (!spec) throw coded('unknown_bucket');
  const bucket = env?.[spec.binding];
  if (!bucket) throw coded('bucket_not_configured');
  return { bucket, open: spec.open };
}

export async function lockedDatabase(env) {
  if (!env?.DB) throw coded('db_not_configured');
  const key = copyKey(env);
  return lockDatabase(await readWholeCopy(env.DB), key);
}

export async function listFiles(env, name, cursor) {
  const { bucket } = bucketFor(env, name);
  const page = await bucket.list({ limit: 1000, ...(cursor ? { cursor } : {}), include: ['httpMetadata'] });
  return {
    files: page.objects.filter((o) => !o.key.startsWith('safe-copies/')).map((o) => ({
      key: o.key, etag: o.etag, size: o.size, type: o.httpMetadata?.contentType || '',
    })),
    cursor: page.truncated ? page.cursor : null,
  };
}

/** One file: as it is from a public bucket, locked from the private one. */
export async function copiedFile(env, name, key) {
  const { bucket, open } = bucketFor(env, name);
  const object = await bucket.get(key);
  if (!object) throw coded('file_not_found');
  if (open) return object.body;
  return lockFile({
    key,
    type: object.httpMetadata?.contentType || 'application/octet-stream',
    bytes: new Uint8Array(await object.arrayBuffer()),
  }, copyKey(env));
}

/* ── knowing that it still happens ──────────────────────────────────── */

const readJson = async (bucket, key) => {
  const stored = await bucket?.get(key);
  return stored ? JSON.parse(await stored.text()) : null;
};

export const readReceipt = (env) => readJson(env?.ARTWORK_REGISTRY_BACKUP, RECEIPT_KEY);

/** Keep only the known, short fields of what the job says it did. */
export async function saveReceipt(env, body, now = new Date()) {
  const places = Array.isArray(body?.places) ? body.places.slice(0, 6).map((p) => ({
    name: String(p?.name || '').slice(0, 60),
    ok: p?.ok === true,
    files: Number.isSafeInteger(p?.files) ? p.files : 0,
    waiting: Number.isSafeInteger(p?.waiting) ? p.waiting : 0,
  })) : [];
  const ok = body?.ok === true && places.length > 0 && places.every((p) => p.ok);
  const { bucket } = bucketFor(env, 'private');
  const before = await readReceipt(env).catch(() => null);
  const receipt = {
    at: now.toISOString(), ok, places,
    lastGoodAt: ok ? now.toISOString() : before?.lastGoodAt ?? null,
  };
  await bucket.put(RECEIPT_KEY, JSON.stringify(receipt), { httpMetadata: { contentType: 'application/json' } });
  return receipt;
}

export function daysSilent(receipt, now = new Date()) {
  if (!receipt) return null; // never switched on: nothing to miss yet
  return Math.floor((now.getTime() - Date.parse(receipt.lastGoodAt ?? receipt.at)) / DAY);
}

let lastLook = 0;

/**
 * The job warns when it fails, but a job that no longer runs says nothing.
 * So the site watches it: once an hour at most, a visit looks at the last
 * receipt and writes to Adrian when no good copy has left for SILENCE_DAYS.
 */
export async function warnIfCopiesStopped(env, { now = new Date(), fetchImpl = fetch, force = false } = {}) {
  if (!env?.RESEND_API_KEY || !env?.ARTWORK_REGISTRY_BACKUP) return false;
  if (!force && now.getTime() - lastLook < 3600000) return false;
  lastLook = now.getTime();
  try {
    const receipt = await readReceipt(env);
    const days = daysSilent(receipt, now);
    if (days === null || days < SILENCE_DAYS) return false;
    const warned = await readJson(env.ARTWORK_REGISTRY_BACKUP, WARNED_KEY);
    if (warned && now.getTime() - Date.parse(warned.at) < SILENCE_DAYS * DAY) return false;
    // Marked first: two visits at once should not become two emails.
    await env.ARTWORK_REGISTRY_BACKUP.put(WARNED_KEY, JSON.stringify({ at: now.toISOString() }));
    const sent = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: `Adrian Rasmussen Art <${env.RESEND_FROM_EMAIL || 'noreply@adrianrasmussen.com'}>`,
        to: [env.INQUIRY_TO_EMAIL || 'technicianofthesacred@gmail.com'],
        subject: 'Your safe copies have stopped',
        text: `No complete copy of your website and registry has left Cloudflare for ${days} days.\n\n`
          + 'Nothing is lost, and the older copies are still where they were. But anything new since then is only in one place.\n\n'
          + 'The daily job is "Safe copies" on GitHub:\nhttps://github.com/adroart/Adrian-Website/actions/workflows/safe-copies.yml\n'
          + 'If GitHub says it is disabled, press Enable. If it is failing, the last run says why.\n',
      }),
    });
    return sent.ok;
  } catch {
    return false;
  }
}
