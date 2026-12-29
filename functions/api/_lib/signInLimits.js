/**
 * How often one place may ask for sign-in codes or try passwords.
 *
 * Better Auth keeps its own counts in memory, and Cloudflare spreads visitors
 * over many short-lived copies of this code, so those counts never add up.
 * These live in the shared `rate_limit_hits` table (migration 003). Without
 * the table, or when the database fails, the count falls back to memory: a
 * limit must never be the reason someone can't sign in.
 *
 * The widest counts, on an email alone, are loose on purpose. A stranger can
 * spend them, and that must not shut a keeper out for longer than an hour.
 * Emails and addresses are kept only as a hash.
 */
import { clientIp, rateLimit } from './ratelimit.js';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// Checked in this order, stopping at the first refusal, so that one refused
// address can't use up the count that belongs to the email.
const CODE_LETTERS = [
  { by: 'address', max: 40, windowMs: HOUR },
  { by: 'both', max: 5, windowMs: 10 * MINUTE },
  { by: 'email', max: 20, windowMs: HOUR },
];
const PASSWORDS = [
  { by: 'address', max: 60, windowMs: HOUR },
  { by: 'both', max: 10, windowMs: 15 * MINUTE },
  { by: 'email', max: 60, windowMs: HOUR },
];

const LIMITED = new Map([
  ['/api/auth/email-otp/send-verification-otp', ['letter', CODE_LETTERS]],
  ['/api/auth/email-otp/request-password-reset', ['letter', CODE_LETTERS]],
  ['/api/auth/forget-password/email-otp', ['letter', CODE_LETTERS]],
  ['/api/auth/sign-in/email', ['password', PASSWORDS]],
  ['/api/auth/sign-up/email', ['password', PASSWORDS]],
]);

/** One home or phone holds a whole IPv6 /64, so its first four groups are the address. */
export function addressOf(ip) {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head, tail = ''] = ip.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const gap = ip.includes('::') ? Array(Math.max(0, 8 - left.length - right.length)).fill('0') : [];
  return [...left, ...gap, ...right].slice(0, 4).map((group) => group.replace(/^0+(?=.)/, '')).join(':');
}

async function shortHash(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].slice(0, 16).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function countHit(db, bucket, { max, windowMs }, now) {
  try {
    const row = await db.prepare(
      `INSERT INTO rate_limit_hits (bucket, count, window_start) VALUES (?1, 1, ?2)
       ON CONFLICT(bucket) DO UPDATE SET
         count = CASE WHEN ?2 - window_start >= ?3 THEN 1 ELSE count + 1 END,
         window_start = CASE WHEN ?2 - window_start >= ?3 THEN ?2 ELSE window_start END
       RETURNING count, window_start`,
    ).bind(bucket, now, windowMs).first();
    const count = Number(row.count);
    return {
      allowed: count <= max,
      retryAfter: Math.max(1, Math.ceil((Number(row.window_start) + windowMs - now) / 1000)),
      opened: count === 1,
    };
  } catch {
    return { ...rateLimit(bucket, { max, windowMs }), opened: false };
  }
}

async function forgetOldCounts(db, now) {
  try {
    await db.prepare("DELETE FROM rate_limit_hits WHERE bucket LIKE 'site:%' AND window_start < ?1")
      .bind(now - DAY).run();
  } catch {
    // Tidying only. The next visit tries again.
  }
}

/**
 * Seconds to wait when one address has sent this public form too often in an
 * hour, or 0 to let it through. Counted in the same table as sign-ins.
 */
export async function waitForForm(request, env, waitUntil, form, max, now = Date.now()) {
  const bucket = `site:form:${form}:${await shortHash(addressOf(clientIp(request)))}`;
  const hit = await countHit(env.DB, bucket, { max, windowMs: HOUR }, now);
  if (hit.opened) waitUntil?.(forgetOldCounts(env.DB, now));
  return hit.allowed ? 0 : hit.retryAfter;
}

/** Whether one inbox may be sent another letter of this kind today, whoever asked for it. */
export async function mayWriteTo(env, kind, email, max, now = Date.now()) {
  const bucket = `site:to:${kind}:${await shortHash(email.trim().toLowerCase())}`;
  return (await countHit(env.DB, bucket, { max, windowMs: DAY }, now)).allowed;
}

/** A 429 answer when this request goes over a limit, or null to let it through. */
export async function refuseTooManySignIns(request, env, waitUntil, now = Date.now()) {
  if (request.method !== 'POST') return null;
  const path = new URL(request.url).pathname.replace(/\/{2,}/g, '/').replace(/\/$/, '');
  const limited = LIMITED.get(path);
  if (!limited) return null;
  const [kind, rules] = limited;

  let email = '';
  try {
    const body = await request.clone().json();
    if (typeof body?.email === 'string') email = body.email.trim().toLowerCase();
  } catch {
    // Not readable: Better Auth refuses it, and it still counts for the address.
  }
  const address = addressOf(clientIp(request));

  for (const rule of rules) {
    if (rule.by !== 'address' && !email) continue;
    const who = { address, email, both: `${address} ${email}` }[rule.by];
    const bucket = `site:${kind}:${rule.by}:${await shortHash(who)}`;
    const hit = await countHit(env.DB, bucket, rule, now);
    if (hit.opened && rule.by === 'address') waitUntil?.(forgetOldCounts(env.DB, now));
    if (!hit.allowed) {
      return Response.json(
        { message: 'Too many requests. Please try again later.' },
        { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': String(hit.retryAfter) } },
      );
    }
  }
  return null;
}
