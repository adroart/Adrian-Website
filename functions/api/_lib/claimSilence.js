/**
 * Thirty-day silence windows on contested claims (migration 038), evaluated
 * by authenticated touches and the closed, manually runnable bounded service
 * sweep. evaluateSilence sends whichever reminders have come due, records
 * them, and, once the deadline has lapsed after the reminders soaked, EXECUTES
 * the pass through the exact governed transfer path migration 024 installed
 * (intent + parties + 'transferred' lineage event + receipt gateway, the same
 * SQL sequence the admin steward-transfer flow in
 * functions/api/admin/maintenance/[id]/actions.js issues). The silence pass
 * never bypasses the receipt model; it executes it.
 *
 * The design contract (todo/plans/collector-screen-wording.md, "The passing
 * confirmation"): when someone claims a held piece, the registered caretaker
 * is emailed; logging in is the identity proof. Silence for thirty days, with
 * more than one reminder across it, passes the piece to the claimant, both
 * sides notified. Ordinary account and piece activity never decides the
 * claim. Only an
 * active refusal reaches Adrian (a claim_refusal_review maintenance event on
 * the maintenance desk). A piece is never orphaned.
 *
 * Once the piece is the key (LAUNCH_FLAGS.pieceIsKey, canon G74 and G75) that
 * changes: the thirty silent days bring the request to Adrian, only thirty more
 * without Adrian's answer pass the piece, and a refusal ends it there.
 *
 * FAIL CLOSED: a reminder is recorded only after its email actually sent, and
 * the pass never executes unless every reminder kind is recorded AND the last
 * one has soaked (so a first touch on day 31 can send the reminders but can
 * never pass the piece in the same breath). If email infrastructure is not
 * configured, nothing is recorded and the window simply stays open; the
 * claimant sees only the normal pending state.
 *
 * Marking: the public lineage payload for a governed transfer is structurally
 * fixed by migration 024 to exactly {fromRef, toRef, transferKind} with
 * transferKind from the canonical set, so the silence pass rides as
 * transferKind 'inheritance' there. The 'silence_pass' kind is recorded where
 * it can be: in the maintenance event's reason and in the window row itself
 * (status 'passed' linked to the claim and the receipt via the maintenance
 * event's intent).
 */

import {
  commitMaintenanceMutation,
  findMaintenanceEventByIdempotencyKey,
  maintenanceMutationFingerprint,
} from './registryMaintenance.js';
import { prepareNextLineageEvent } from './lineage.js';
import { syncTransferCollectorLetters } from './collectorLetters.js';
import { legacyEnabled } from './keeper.js';
import { pieceIsKeyEnabled, sendBackupClaimNotice, sendBackupMovedNotice } from './backupEmail.js';
import {
  isSecondKeeper, secondKeeperBeforePassing, tellSecondKeeperMoved, tellSecondKeeperOfClaim,
} from './keepTogether.js';
import { showLightAfterPassing } from './pieceLight.js';
import { refreshPieceRecord } from './pieceRecordRefresh.js';
import { createClaimAnswerLink } from './claimAnswer.js';
import { closeRequestsStatements, tellClosedRequests } from './closeRequests.js';
import { ADRIAN_ACTOR, SILENCE_PASS_ACTOR } from './systemActors.js';
import {
  REGISTRY_CONTACT, pieceLink, pieceTitle, registryLetter, sendRegistryEmail,
} from './registryMail.js';

export const SILENCE_WINDOW_DAYS = 30;
export const SILENCE_REMINDER_SCHEDULE = [
  { kind: 'day7', afterDays: 7 },
  { kind: 'day21', afterDays: 21 },
  // Migration 038 fixed this historical identifier. Current policy sends it
  // after 28 full days while retaining `day29` in immutable records.
  { kind: 'day29', afterDays: 28 },
];
/** The last reminder must have soaked this long before a pass may execute. */
export const SILENCE_PASS_SOAK_DAYS = 2;
export { SILENCE_PASS_ACTOR };
/** Adrian is asked again this many days into the second wait. */
const SECOND_WAIT_REMINDER_DAYS = 21;

const DAY_MS = 86_400_000;

function isoAfterDays(iso, days) {
  const base = Date.parse(iso);
  if (!Number.isFinite(base)) throw new Error('invalid_silence_timestamp');
  return new Date(base + days * DAY_MS).toISOString();
}

function validIso(value) {
  if (typeof value !== 'string' || !value) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

function requiredId(value, error) {
  const normalized = typeof value === 'string' ? value.trim() : '';
  if (!normalized || normalized.length > 128) throw new Error(error);
  return normalized;
}

function missingInfrastructure(error) {
  return error instanceof Error && /no such table/i.test(error.message);
}

async function sha256Hex(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function deliveryKey(windowId, kind) {
  return `claim-silence:${windowId}:${kind}`;
}

async function deliveryRecorded(db, windowId, kind) {
  const row = await db.prepare(
    'SELECT 1 AS sent FROM claim_silence_deliveries WHERE window_id = ?1 AND kind = ?2',
  ).bind(windowId, kind).first();
  return Boolean(row);
}

async function sendDurableDelivery(db, env, { windowId, kind, to, message, now }) {
  try {
    if (await deliveryRecorded(db, windowId, kind)) return { sent: true, replayed: true };
  } catch (error) {
    if (missingInfrastructure(error)) return { sent: false, unavailable: true };
    throw error;
  }
  const idempotencyKey = deliveryKey(windowId, kind);
  if (!await sendRegistryEmail(env, { to, ...message, idempotencyKey })) return { sent: false };
  try {
    const inserted = await db.prepare(
      `INSERT INTO claim_silence_deliveries
         (id, window_id, kind, provider_idempotency_key, sent_at)
       SELECT ?1, ?2, ?3, ?4, ?5
        WHERE NOT EXISTS (
          SELECT 1 FROM claim_silence_deliveries WHERE window_id = ?2 AND kind = ?3
        )`,
    ).bind(`csd-${crypto.randomUUID()}`, windowId, kind, idempotencyKey, now).run();
    return { sent: true, replayed: Number(inserted?.meta?.changes ?? 0) !== 1 };
  } catch (error) {
    if (/UNIQUE constraint failed/i.test(String(error?.message))) {
      return { sent: true, replayed: true };
    }
    throw error;
  }
}

const longDate = (iso) => new Date(iso).toLocaleDateString('en-GB', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
});

/** How passing on works, told to each new keeper so it is no surprise later. */
const HOW_IT_PASSES = 'When you pass it on one day, the next person scans the underside and we write to you. One tap says yes, and it is theirs.';

/** `passesOn` is set once Adrian has been asked too: the day it passes by itself. */
function reminderEmail(title, link, passesOn = null) {
  if (pieceIsKeyEnabled()) {
    return {
      subject: `${title} is waiting for your answer`,
      html: registryLetter({
        heading: `Did ${title} change hands?`,
        paragraphs: [
          `We are writing because you are the keeper of ${title}. Someone used the code on its underside and asked to become its keeper. Nothing has moved.`,
          'If you sold it or gave it to them, say yes and it is theirs. If it is still with you, say so and it stays yours.',
          passesOn
            ? `We have not heard from you, so Adrian has been asked too. If neither of you answers by ${longDate(passesOn)}, it passes to them.`
            : 'If we do not hear from you for thirty days, we ask Adrian. If Adrian does not answer for thirty more, it passes to them.',
        ],
        link,
        linkLabel: 'Answer with one tap',
      }),
    };
  }
  return {
    subject: `${title} is waiting for your answer`,
    html: registryLetter({
      heading: 'A passing awaits your word',
      paragraphs: [
        `Someone holding ${title} has asked to become its keeper. Nothing has moved. Tell us if the piece is still yours, or let it go to them.`,
        'If we do not hear from you within thirty days of the request, the piece will pass to the person holding it, and both of you will be told.',
      ],
      link,
      linkLabel: 'Answer for the piece',
    }),
  };
}

/** `letGoBy` is the actor whose yes moved it, or null when the silence did. */
function passEmail(title, side, link, letGoBy) {
  const letGo = Boolean(letGoBy);
  const isKey = pieceIsKeyEnabled();
  const byAdrian = letGoBy === ADRIAN_ACTOR;
  const lines = {
    steward: isKey && (byAdrian || !letGo)
      ? `We wrote to you several times and did not hear from you${byAdrian ? ', so Adrian answered' : ', and Adrian did not answer either'}. ${title} has passed to the person holding it. If this is not right, write to ${REGISTRY_CONTACT}.`
      : letGo
      ? `You let ${title} go. It now rests with the person holding it, and what you shared in it stays with it.`
      : `Thirty days passed without your word, after several reminders. ${title} has passed to the person holding it. If this is not right, write to ${REGISTRY_CONTACT} and Adrian will look at it himself.`,
    claimant: isKey && (byAdrian || !letGo)
      ? `Its keeper did not answer, so ${title} has passed to you. It is now yours to carry. Its story continues with you.`
      : letGo
      ? `Its keeper has let ${title} go to you. It is now yours to carry. Its story continues with you.`
      : `The thirty days of silence have completed. ${title} is now yours to carry. Its story continues with you.`,
  };
  // In an inbox "the passing is complete" can read like a death. Said of the keeper, not of
  // where the piece is: a yes can come before the piece has travelled.
  const heading = side === 'claimant' ? `You are the keeper of ${title} now` : `${title} has a new keeper`;
  return {
    subject: heading,
    html: registryLetter({
      heading,
      paragraphs: [lines[side], ...(isKey && side === 'claimant' ? [HOW_IT_PASSES] : [])],
      // For its new keeper the page asks for the sign in first: signed out, it reads as someone else's.
      link: isKey && side === 'claimant' ? `${link}&answer=1` : link, linkLabel: 'Open the piece',
    }),
  };
}

function askAdrianEmail(title, link, { keeperEmail, claimantEmail, askedOn, passesOn }) {
  return {
    subject: `${title} needs your answer`,
    html: registryLetter({
      heading: `Should ${title} go to a new keeper?`,
      paragraphs: [
        `${claimantEmail} used the code on the underside of ${title} and asked to become its keeper on ${longDate(askedOn)}. We wrote to its keeper, ${keeperEmail}, several times and heard nothing.`,
        `If you do not answer by ${longDate(passesOn)}, it passes to them by itself.`,
      ],
      link,
      linkLabel: 'Answer with one tap',
    }),
  };
}

function adrianAskedEmail(title, passesOn) {
  return {
    subject: `We are still asking about ${title}`,
    html: registryLetter({
      heading: `We are still asking about ${title}`,
      paragraphs: [`Its keeper has not answered, so Adrian has been asked. If nobody says no by ${longDate(passesOn)}, it passes to you. We will write to you either way.`],
    }),
  };
}

function refusedEmail(title, byAdrian) {
  return {
    subject: `${title} stays with its keeper`,
    html: registryLetter({
      heading: 'It stays with its keeper',
      paragraphs: [
        byAdrian
          ? `Its keeper did not answer, so we asked Adrian, who has decided that ${title} stays with its keeper. Nothing has moved.`
          : `We asked the keeper of ${title} to let it go to you, and they said it is still theirs. Nothing has moved.`,
        `If you bought it or were given it, talk to the person it came from. They can say yes the next time you ask. If you can't settle it, write to ${REGISTRY_CONTACT}.`,
      ],
    }),
  };
}

async function stewardEmailFor(db, keeperUserId) {
  if (!keeperUserId) return null;
  const row = await db.prepare(
    'SELECT email FROM user WHERE id = ?1',
  ).bind(keeperUserId).first();
  const email = typeof row?.email === 'string' ? row.email.trim() : '';
  return email || null;
}

/** The letter that asks the keeper, with a link of its own to answer from. */
async function keeperLetter(db, env, { windowId, keeperUserId, pieceId, publicCode, passesOn }, now) {
  const link = await createClaimAnswerLink(db, env, { windowId, userId: keeperUserId, now })
    || pieceLink(env, { pieceId, publicCode, answer: true });
  return reminderEmail(await pieceTitle(env, pieceId), link, passesOn);
}

export async function sendInitialSilenceNotice(db, env, { windowId, keeperUserId, pieceId, publicCode }, now) {
  const to = await stewardEmailFor(db, keeperUserId);
  if (!to) return { sent: false };
  // Asked again on every sweep: a letter that went out makes no new link.
  try {
    if (await deliveryRecorded(db, windowId, 'initial_steward')) return { sent: true, replayed: true };
  } catch (error) {
    if (missingInfrastructure(error)) return { sent: false, unavailable: true };
    throw error;
  }
  const message = await keeperLetter(db, env, { windowId, keeperUserId, pieceId, publicCode }, now);
  const delivery = await sendDurableDelivery(db, env, { windowId, kind: 'initial_steward', to, message, now });
  if (delivery.sent && !delivery.replayed) {
    await sendBackupClaimNotice({ ...env, DB: db }, { userId: keeperUserId, windowId, pieceId, now });
    await tellSecondKeeperOfClaim({ ...env, DB: db }, { windowId });
  }
  return delivery;
}

/**
 * Open the silence window for a freshly opened (or rediscovered) contested
 * claim. Idempotent and race-safe: one window per claim request, created only
 * while the claim is still pending. Never throws for a lost race.
 */
export async function openSilenceWindow(db, claimRequest, now) {
  const claimRequestId = requiredId(
    claimRequest?.requestId ?? claimRequest?.id,
    'invalid_claim_request_id',
  );
  const keeperPieceId = requiredId(
    claimRequest?.keeperPieceId ?? claimRequest?.keeper_piece_id,
    'invalid_keeper_piece_id',
  );
  const openedAt = claimRequest?.createdAt ?? claimRequest?.created_at ?? now;
  if (!validIso(openedAt)) throw new Error('invalid_silence_timestamp');
  const deadlineAt = isoAfterDays(openedAt, SILENCE_WINDOW_DAYS);
  const id = `csw-${crypto.randomUUID()}`;
  try {
    const inserted = await db.prepare(
      `INSERT INTO claim_silence_windows
         (id, claim_request_id, keeper_piece_id, opened_at, deadline_at, status)
       SELECT ?1, ?2, ?3, ?4, ?5, 'open'
        WHERE EXISTS (
          SELECT 1 FROM artwork_claim_requests
           WHERE id = ?2 AND keeper_piece_id = ?3 AND status = 'pending'
        )
        AND NOT EXISTS (
          SELECT 1 FROM claim_silence_windows WHERE claim_request_id = ?2
        )`,
    ).bind(id, claimRequestId, keeperPieceId, openedAt, deadlineAt).run();
    if (inserted?.success === true && Number(inserted.meta?.changes) === 1) {
      return { ok: true, status: 'opened', windowId: id };
    }
  } catch (error) {
    if (missingInfrastructure(error)) return { ok: false, status: 'unavailable' };
    // A concurrent open hitting UNIQUE(claim_request_id) is a success story.
    if (!/UNIQUE constraint failed/i.test(String(error?.message))) throw error;
  }
  const existing = await db.prepare(
    'SELECT id FROM claim_silence_windows WHERE claim_request_id = ?1',
  ).bind(claimRequestId).first();
  if (existing) return { ok: true, status: 'existing', windowId: existing.id };
  return { ok: false, status: 'not_opened' };
}

async function loadPiece(db, selector) {
  const byPublicCode = typeof selector?.publicCode === 'string' && selector.publicCode.trim();
  const key = byPublicCode
    ? selector.publicCode.trim()
    : requiredId(selector?.keeperPieceId, 'invalid_silence_selector');
  return db.prepare(
    `SELECT id, piece_id, public_code, edition_number, keeper_user_id, claimed_at,
            released_at, current_display_location, steward_version,
            lineage_event_count, lineage_head_hash
       FROM keeper_pieces
      WHERE ${byPublicCode ? 'public_code' : 'id'} = ?1`,
  ).bind(key).first();
}

async function activeWindows(db, keeperPieceId) {
  const rows = await db.prepare(
    `SELECT window.id AS window_id, window.opened_at, window.deadline_at,
            window.status AS window_status,
            claim.id AS claim_id, claim.requester_user_id,
            claim.requester_email, claim.status AS claim_status
       FROM claim_silence_windows window
       JOIN artwork_claim_requests claim ON claim.id = window.claim_request_id
      WHERE window.keeper_piece_id = ?1
        AND window.status IN ('open', 'reminded')
      ORDER BY window.opened_at, window.id`,
  ).bind(keeperPieceId).all();
  return rows?.results ?? [];
}

async function ensureWindowsForPendingClaims(db, keeperPieceId, now) {
  const pending = await db.prepare(
    `SELECT claim.id, claim.keeper_piece_id, claim.created_at
       FROM artwork_claim_requests claim
      WHERE claim.keeper_piece_id = ?1 AND claim.status = 'pending'
        AND NOT EXISTS (
          SELECT 1 FROM claim_silence_windows window
           WHERE window.claim_request_id = claim.id
        )`,
  ).bind(keeperPieceId).all();
  for (const claim of pending?.results ?? []) {
    await openSilenceWindow(db, claim, now);
  }
}

function letterAbout(piece, window) {
  return {
    windowId: window.window_id, keeperUserId: piece.keeper_user_id,
    pieceId: piece.piece_id, publicCode: piece.public_code,
  };
}

async function recordedReminders(db, windowId) {
  const rows = await db.prepare(
    'SELECT kind, sent_at FROM claim_silence_reminders WHERE window_id = ?1',
  ).bind(windowId).all();
  return rows?.results ?? [];
}

/**
 * Send whichever reminders have come due for one window and record each one
 * only after its email actually sent (fail closed). Concurrency-safe: the
 * UNIQUE(window_id, kind) guard means a raced duplicate records exactly once.
 * Returns how many reminders were newly recorded.
 */
async function sendDueReminders(db, env, { piece, window }, now) {
  const already = new Set((await recordedReminders(db, window.window_id))
    .map((row) => row.kind));
  const due = SILENCE_REMINDER_SCHEDULE.filter((entry) => !already.has(entry.kind)
    && Date.parse(now) >= Date.parse(isoAfterDays(window.opened_at, entry.afterDays)));
  if (due.length === 0) return 0;

  const stewardEmail = await stewardEmailFor(db, piece.keeper_user_id);
  if (!stewardEmail) {
    console.error('[claimSilence] no steward email; reminders withheld for', window.window_id);
    return 0;
  }
  const message = await keeperLetter(db, env, letterAbout(piece, window), now);
  let recorded = 0;
  for (const entry of due) {
    const sent = await sendRegistryEmail(env, {
      to: stewardEmail, ...message,
      idempotencyKey: deliveryKey(window.window_id, `reminder-${entry.kind}`),
    });
    if (!sent) {
      // Fail closed: an unsent reminder is never recorded, and without the
      // recorded reminders the pass can never execute (migration 038 also
      // enforces this structurally). The window simply stays where it is.
      console.error('[claimSilence] reminder email not sent; window stays open:', window.window_id, entry.kind);
      break;
    }
    try {
      const inserted = await db.prepare(
        `INSERT INTO claim_silence_reminders (id, window_id, kind, sent_at)
         SELECT ?1, ?2, ?3, ?4
          WHERE NOT EXISTS (
            SELECT 1 FROM claim_silence_reminders
             WHERE window_id = ?2 AND kind = ?3
          )`,
      ).bind(`csr-${crypto.randomUUID()}`, window.window_id, entry.kind, now).run();
      if (inserted?.success === true && Number(inserted.meta?.changes) === 1) recorded += 1;
    } catch (error) {
      if (!/UNIQUE constraint failed/i.test(String(error?.message))) throw error;
    }
  }
  if (recorded > 0) {
    await sendBackupClaimNotice({ ...env, DB: db }, {
      userId: piece.keeper_user_id, windowId: window.window_id, pieceId: piece.piece_id, now,
    });
    await tellSecondKeeperOfClaim({ ...env, DB: db }, { windowId: window.window_id });
  }
  if (recorded > 0 && window.window_status === 'open') {
    await db.prepare(
      `UPDATE claim_silence_windows SET status = 'reminded'
        WHERE id = ?1 AND status = 'open'`,
    ).bind(window.window_id).run();
  }
  return recorded;
}

/**
 * The keeper opened their piece while someone was asking for it. Looking is
 * not an answer, but it is not silence either: the thirty days begin again,
 * for this request. Call it for every open one. Returns the new last day, or null while the switch is off.
 */
export async function noteKeeperSeen(db, windowId, now) {
  if (!pieceIsKeyEnabled()) return null;
  await db.prepare(
    `INSERT INTO claim_silence_seen (window_id, seen_at) VALUES (?1, ?2)
     ON CONFLICT(window_id) DO UPDATE SET seen_at = excluded.seen_at, reminded_at = NULL`,
  ).bind(windowId, now).run();
  // They are there after all, so Adrian is no longer being asked.
  await db.prepare('DELETE FROM claim_second_waits WHERE window_id = ?1').bind(windowId).run();
  return isoAfterDays(now, SILENCE_WINDOW_DAYS);
}

/** The last day once the main keeper has looked, read without looking for them. */
export async function deadlineSinceSeen(db, windowId) {
  if (!pieceIsKeyEnabled()) return null;
  const seen = await db.prepare('SELECT seen_at FROM claim_silence_seen WHERE window_id = ?1').bind(windowId).first();
  return seen ? isoAfterDays(seen.seen_at, SILENCE_WINDOW_DAYS) : null;
}

/**
 * Whether the silence since the keeper last looked is long enough to pass the
 * piece. One more letter goes out first, and has to soak like the others.
 */
async function silentSinceSeen(db, env, { piece, window }, now) {
  if (!pieceIsKeyEnabled()) return { silent: true, sent: 0 };
  let seen;
  try {
    seen = await db.prepare('SELECT seen_at, reminded_at FROM claim_silence_seen WHERE window_id = ?1')
      .bind(window.window_id).first();
  } catch (error) {
    if (missingInfrastructure(error)) return { silent: true, sent: 0 };
    throw error;
  }
  if (!seen) return { silent: true, sent: 0 };
  if (seen.reminded_at) {
    return {
      silent: Date.parse(now) >= Date.parse(isoAfterDays(seen.seen_at, SILENCE_WINDOW_DAYS))
        && Date.parse(now) >= Date.parse(isoAfterDays(seen.reminded_at, SILENCE_PASS_SOAK_DAYS)),
      sent: 0,
    };
  }
  if (Date.parse(now) < Date.parse(isoAfterDays(seen.seen_at, 21))) return { silent: false, sent: 0 };
  const to = await stewardEmailFor(db, piece.keeper_user_id);
  const sent = Boolean(to) && await sendRegistryEmail(env, {
    to,
    ...await keeperLetter(db, env, letterAbout(piece, window), now),
    idempotencyKey: deliveryKey(window.window_id, `seen-${seen.seen_at}`),
  });
  if (!sent) return { silent: false, sent: 0 };
  await db.prepare('UPDATE claim_silence_seen SET reminded_at = ?2 WHERE window_id = ?1 AND seen_at = ?3')
    .bind(window.window_id, now, seen.seen_at).run();
  await sendBackupClaimNotice({ ...env, DB: db }, {
    userId: piece.keeper_user_id, windowId: window.window_id, pieceId: piece.piece_id, now,
  });
  await tellSecondKeeperOfClaim({ ...env, DB: db }, { windowId: window.window_id });
  return { silent: false, sent: 1 };
}

/** The day the piece passes by itself, once Adrian has been asked, or null. */
export async function secondWaitEnds(db, windowId) {
  if (!pieceIsKeyEnabled()) return null;
  const wait = await db.prepare('SELECT asked_at FROM claim_second_waits WHERE window_id = ?1').bind(windowId).first();
  return wait ? isoAfterDays(wait.asked_at, SILENCE_WINDOW_DAYS) : null;
}

/**
 * The keeper's thirty silent days are over, so Adrian is asked (canon G75).
 * Thirty more, with a second letter that has soaked, and the piece may pass:
 * the registry has to go on when nobody is there to answer. Both the keeper
 * and Adrian are written to each time, and nothing is recorded unless both
 * letters went out.
 */
async function secondWait(db, env, { piece, window }, now) {
  if (!pieceIsKeyEnabled()) return { over: true, sent: 0 };
  let wait;
  try {
    wait = await db.prepare('SELECT asked_at, reminded_at FROM claim_second_waits WHERE window_id = ?1')
      .bind(window.window_id).first();
  } catch (error) {
    if (missingInfrastructure(error)) return { over: false, sent: 0 };
    throw error;
  }
  if (wait?.reminded_at) {
    return {
      over: Date.parse(now) >= Date.parse(isoAfterDays(wait.asked_at, SILENCE_WINDOW_DAYS))
        && Date.parse(now) >= Date.parse(isoAfterDays(wait.reminded_at, SILENCE_PASS_SOAK_DAYS)),
      sent: 0,
    };
  }
  if (wait && Date.parse(now) < Date.parse(isoAfterDays(wait.asked_at, SECOND_WAIT_REMINDER_DAYS))) {
    return { over: false, sent: 0 };
  }

  const keeperEmail = await stewardEmailFor(db, piece.keeper_user_id);
  if (!keeperEmail) return { over: false, sent: 0 };
  // A letter that goes out late still gives its two days.
  const passesOn = [
    isoAfterDays(wait?.asked_at ?? now, SILENCE_WINDOW_DAYS), isoAfterDays(now, SILENCE_PASS_SOAK_DAYS),
  ].sort().at(-1);
  const title = await pieceTitle(env, piece.piece_id);
  const round = wait ? `again-${wait.asked_at}` : `first-${now.slice(0, 10)}`;
  const toAdrian = await sendRegistryEmail(env, {
    to: env.INQUIRY_TO_EMAIL || REGISTRY_CONTACT,
    ...askAdrianEmail(title, await createClaimAnswerLink(db, env, { windowId: window.window_id, now }), {
      keeperEmail, claimantEmail: window.requester_email, askedOn: window.opened_at, passesOn,
    }),
    idempotencyKey: deliveryKey(window.window_id, `adrian-${round}`),
  });
  const toKeeper = toAdrian && await sendRegistryEmail(env, {
    to: keeperEmail,
    ...await keeperLetter(db, env, { ...letterAbout(piece, window), passesOn }, now),
    idempotencyKey: deliveryKey(window.window_id, `keeper-${round}`),
  });
  if (!toKeeper) {
    console.error('[claimSilence] second wait letters not sent; nothing moves:', window.window_id);
    return { over: false, sent: 0 };
  }
  await db.prepare(wait
    ? 'UPDATE claim_second_waits SET reminded_at = ?2 WHERE window_id = ?1 AND reminded_at IS NULL'
    : 'INSERT INTO claim_second_waits (window_id, asked_at) VALUES (?1, ?2) ON CONFLICT(window_id) DO NOTHING',
  ).bind(window.window_id, now).run();
  await sendBackupClaimNotice({ ...env, DB: db }, {
    userId: piece.keeper_user_id, windowId: window.window_id, pieceId: piece.piece_id, now,
  });
  await tellSecondKeeperOfClaim({ ...env, DB: db }, { windowId: window.window_id });
  if (!wait && window.requester_email) {
    await sendRegistryEmail(env, {
      to: window.requester_email, ...adrianAskedEmail(title, passesOn),
      idempotencyKey: deliveryKey(window.window_id, `claimant-${round}`),
    });
  }
  return { over: false, sent: 1 };
}

function passEligible(window, reminders, now) {
  if (Date.parse(now) < Date.parse(window.deadline_at)) return false;
  const kinds = new Set(reminders.map((row) => row.kind));
  if (!SILENCE_REMINDER_SCHEDULE.every((entry) => kinds.has(entry.kind))) return false;
  const lastSent = Math.max(...reminders.map((row) => Date.parse(row.sent_at)));
  if (!Number.isFinite(lastSent)) return false;
  // The soak rule: reminders recorded in this same touch have sent_at = now
  // and therefore can never satisfy this, so a pass never executes in the
  // same breath that sent the reminders.
  return Date.parse(now) - lastSent >= SILENCE_PASS_SOAK_DAYS * DAY_MS;
}

/**
 * Execute the pass through the governed transfer path: the same intent +
 * parties + 'transferred' lineage event + receipt-gateway batch the admin
 * transfer flow commits, so migration 024's triggers perform and verify the
 * steward mutation atomically. Deterministic per window (idempotency key,
 * transfer time, snapshots), so concurrent touches converge on one receipt.
 *
 * `letGoBy` is the present keeper, or Adrian once asked, saying yes before the wait is over:
 * the same transfer under the same key, committed on their word instead of
 * their silence. Its window then reads 'superseded', because 'passed' means the
 * silence ran out. Everyone else's request ends in the same batch either way.
 */
async function executeSilencePass(db, env, { piece, window, letGoBy = null }, now) {
  const dbEnv = { DB: db };
  const keeperPieceId = piece.id;
  const targetUserId = window.requester_user_id;
  const idempotencyKey = `silence-pass:${window.window_id}`;
  // Custody starts when the governed receipt actually commits. The deadline
  // authorizes the pass; it does not backdate ownership.
  const transferAt = now;
  const transferKind = 'inheritance';
  const actor = letGoBy || SILENCE_PASS_ACTOR;
  const reason = letGoBy
    ? letGoBy === ADRIAN_ACTOR
      ? `adrian_let_go: the keeper stayed silent and Adrian passed the piece to the claimant (claim ${window.claim_id}).`
      : `keeper_let_go: the current keeper let the piece go to the claimant (claim ${window.claim_id}).`
    : `silence_pass: thirty days of silence after reminders passed stewardship to the claimant (claim ${window.claim_id}).`;

  const target = await db.prepare(
    'SELECT id, email FROM user WHERE id = ?1',
  ).bind(targetUserId).first();
  if (!target?.id) {
    console.error('[claimSilence] pass target account missing; window stays open:', window.window_id);
    return { status: 'pending' };
  }

  const secondKeeperEmail = await secondKeeperBeforePassing(dbEnv, { keeperPieceId, toUserId: targetUserId });

  const finalize = async (transferIntentId, { fresh = false } = {}) => {
    await db.prepare(
      `UPDATE artwork_claim_requests
          SET status = 'approved', resolved_at = ?2, resolved_by_user_id = ?3
        WHERE id = ?1 AND status = 'pending'`,
    ).bind(window.claim_id, now, SILENCE_PASS_ACTOR.userId).run();
    await db.prepare(
      `UPDATE claim_silence_windows SET status = 'passed', passed_at = ?2
        WHERE id = ?1 AND status IN ('open', 'reminded')`,
    ).bind(window.window_id, now).run();
    if (transferIntentId && fresh) {
      await tellClosedRequests({ ...env, DB: db }, {
        keeperPieceId, pieceId: piece.piece_id, byUserId: actor.userId, at: transferAt,
      });
      await sendBackupMovedNotice({ ...env, DB: db }, { userId: piece.keeper_user_id, pieceId: piece.piece_id });
      await tellSecondKeeperMoved({ ...env, DB: db }, { to: secondKeeperEmail, pieceId: piece.piece_id });
      await showLightAfterPassing({ ...env, DB: db }, { transferIntentId });
    }
    if (transferIntentId) {
      await syncTransferCollectorLetters({ ...env, DB: db }, { transferIntentId });
    }
    // Use the actual receipt time, never a backdated deadline.
    await refreshPieceRecord({ ...env, DB: db }, {
      keeperPieceId,
      trigger: 'transfer',
      generatedAt: transferAt,
      includeLegacySections: legacyEnabled(),
    });
    const title = await pieceTitle(env, piece.piece_id);
    const link = pieceLink(env, { pieceId: piece.piece_id, publicCode: piece.public_code });
    const stewardEmail = await stewardEmailFor(db, piece.keeper_user_id);
    const claimantEmail = typeof window.requester_email === 'string'
      ? window.requester_email
      : target.email;
    // Both sides are durable, retryable deliveries after the committed truth.
    // A failed notification never rolls back a receipt.
    if (stewardEmail) {
      await sendDurableDelivery(db, env, {
        windowId: window.window_id, kind: 'completion_steward', to: stewardEmail,
        message: passEmail(title, 'steward', link, letGoBy), now,
      });
    }
    if (claimantEmail) {
      await sendDurableDelivery(db, env, {
        windowId: window.window_id, kind: 'completion_claimant', to: claimantEmail,
        message: passEmail(title, 'claimant', link, letGoBy), now,
      });
    }
  };

  const intentByEvent = async (maintenanceEventId) => {
    const row = await db.prepare(
      'SELECT id FROM artwork_transfer_intents WHERE maintenance_event_id = ?1',
    ).bind(maintenanceEventId).first();
    return row?.id ?? null;
  };

  // A pass already committed for this window (concurrent touch, retried
  // request) resolves idempotently: converge the window bookkeeping and stop.
  const existingEvent = await findMaintenanceEventByIdempotencyKey(dbEnv, idempotencyKey);
  if (existingEvent) {
    const transferIntentId = await intentByEvent(existingEvent.id);
    await finalize(transferIntentId);
    return {
      status: 'passed', replayed: true, targetUserId,
      claimedAt: existingEvent.created_at || piece.claimed_at || transferAt,
      transferIntentId,
    };
  }

  if (!piece.keeper_user_id || !piece.claimed_at || piece.released_at) {
    console.error('[claimSilence] piece has no live steward; window stays open:', window.window_id);
    return { status: 'pending' };
  }

  const before = {
    keeperPieceId,
    artworkId: piece.piece_id,
    keeperUserId: piece.keeper_user_id,
    claimedAt: piece.claimed_at,
    releasedAt: null,
    currentDisplayLocation: piece.current_display_location ?? null,
    stewardVersion: piece.steward_version,
  };
  const changes = {
    keeperUserId: targetUserId,
    claimedAt: transferAt,
    releasedAt: null,
    currentDisplayLocation: null,
  };
  const after = {
    keeperPieceId,
    artworkId: piece.piece_id,
    ...changes,
    stewardVersion: piece.steward_version + 1,
  };
  // 64-hex commitment, deterministic per claim, never the raw email.
  const targetEmailCommitment = await sha256Hex(
    `adrian-website:silence-pass-target:v1\n${window.claim_id}\n${String(window.requester_email || '').toLowerCase()}`,
  );
  const maintenanceEventId = `rme-${crypto.randomUUID()}`;
  const transferIntentId = `transfer-${crypto.randomUUID()}`;
  const fromRef = `tp-${crypto.randomUUID()}`;
  const toRef = `tp-${crypto.randomUUID()}`;

  let lineage;
  try {
    lineage = await prepareNextLineageEvent(dbEnv, {
      keeperPieceId,
      eventType: 'transferred',
      eventAt: transferAt,
      publicPayload: { fromRef, toRef, transferKind },
      onlyIfPreviousChanged: true,
    });
  } catch (error) {
    console.error('[claimSilence] lineage unavailable; window stays open:', error?.message);
    return { status: 'pending' };
  }

  const intentStatement = db.prepare(
    `INSERT INTO artwork_transfer_intents
       (id, keeper_piece_id, expected_from_user_id, target_user_id, target_email_commitment,
        expected_steward_version, expected_lineage_count, expected_lineage_hash,
        transfer_kind, maintenance_event_id, lineage_event_id, created_at)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12
      WHERE EXISTS (
        SELECT 1 FROM keeper_pieces
         WHERE id = ?2 AND keeper_user_id = ?3 AND claimed_at = ?13
           AND steward_version = ?6 AND lineage_event_count = ?7
           AND lineage_head_hash IS ?8
      )`,
  ).bind(
    transferIntentId, keeperPieceId, before.keeperUserId, targetUserId,
    targetEmailCommitment, piece.steward_version, lineage.event.sequence - 1,
    lineage.event.previousHash, transferKind, maintenanceEventId, lineage.event.id,
    transferAt, before.claimedAt,
  );
  const partyStatement = (role, userId, publicRef) => db.prepare(
    `INSERT INTO artwork_transfer_parties
       (id, transfer_intent_id, party_role, user_id, public_ref, created_at)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6
      WHERE EXISTS (SELECT 1 FROM artwork_transfer_intents WHERE id = ?2)`,
  ).bind(`party-${crypto.randomUUID()}`, transferIntentId, role, userId, publicRef, transferAt);
  const receiptStatement = db.prepare(
    `INSERT INTO artwork_transfer_receipts (id, transfer_intent_id, committed_at)
     VALUES (?1, ?2, ?3)`,
  ).bind(`receipt-${crypto.randomUUID()}`, transferIntentId, transferAt);

  const result = await commitMaintenanceMutation(dbEnv, {
    target: { type: 'keeper_steward', id: keeperPieceId, artworkId: piece.piece_id },
    changes,
    event: {
      idempotencyKey,
      id: maintenanceEventId,
      eventType: 'steward_transferred',
      keeperPieceId,
      artworkId: piece.piece_id,
      authorization: actor,
      reason,
      before,
      after,
      outcome: 'succeeded',
      relatedRecordId: keeperPieceId,
      createdAt: transferAt,
    },
    expectedVersion: piece.steward_version,
    beforeStatements: [
      ...closeRequestsStatements(db, {
        keeperPieceId, toUserId: targetUserId, byUserId: actor.userId, at: transferAt,
        exceptWindowId: letGoBy ? null : window.window_id,
      }),
      intentStatement,
      partyStatement('from', before.keeperUserId, fromRef),
      partyStatement('to', targetUserId, toRef),
    ],
    afterStatements: [lineage.statement],
    gatewayStatement: receiptStatement,
  });
  if (!result.ok) {
    console.error('[claimSilence] silence pass did not commit:', result.error);
    return { status: 'pending', error: result.error };
  }
  const committedIntentId = result.replayed
    ? await intentByEvent(result.eventId)
    : transferIntentId;
  await finalize(committedIntentId, { fresh: result.replayed !== true });
  return {
    status: 'passed',
    replayed: result.replayed === true,
    targetUserId,
    claimedAt: transferAt,
    transferIntentId: committedIntentId,
  };
}

/**
 * The lazy engine. Call on any touch of a piece that may carry a contested
 * claim (the bind path does; future read hooks can too).
 *
 * selector: { keeperPieceId } or { publicCode }, plus optional touchUserId,
 * the verified session user performing the touch.
 *
 * Returns one of:
 *   { status: 'none' }         no piece or no active window
 *   { status: 'unavailable' }  migration 038 not applied; nothing evaluated
 *   { status: 'pending' }      window(s) active; due reminders handled
 *   { status: 'passed', targetUserId, claimedAt, transferIntentId }
 *                              the deadline had lapsed after soaked reminders
 *                              and the governed pass committed (or replayed)
 */
export async function evaluateSilence(db, env, selector, now) {
  if (!validIso(now)) throw new Error('invalid_silence_timestamp');
  let piece;
  let windows;
  try {
    piece = await loadPiece(db, selector);
    if (!piece) return { status: 'none' };
    await ensureWindowsForPendingClaims(db, piece.id, now);
    windows = await activeWindows(db, piece.id);
  } catch (error) {
    if (missingInfrastructure(error)) return { status: 'unavailable' };
    throw error;
  }
  if (windows.length === 0) return { status: 'none' };

  let remindersSent = 0;
  for (const window of windows) {
    remindersSent += await sendDueReminders(db, env, { piece, window }, now);
  }

  // Oldest eligible window wins the pass; the pass itself closes the rest.
  for (const window of windows) {
    const since = await silentSinceSeen(db, env, { piece, window }, now);
    remindersSent += since.sent;
    if (!since.silent) continue;
    const reminders = await recordedReminders(db, window.window_id);
    if (!passEligible(window, reminders, now)) continue;
    const second = await secondWait(db, env, { piece, window }, now);
    remindersSent += second.sent;
    if (!second.over) break;
    const passed = await executeSilencePass(db, env, { piece, window }, now);
    if (passed.status === 'passed') return { ...passed, remindersSent };
    break;
  }
  return { status: 'pending', remindersSent };
}

async function retryCompletionDeliveries(db, env, windowId, now) {
  const row = await db.prepare(
    `SELECT window.id AS window_id, keeper.piece_id, keeper.public_code,
            claim.requester_email, prior.email AS steward_email,
            claimant.email AS claimant_email,
            event.administrator_user_id AS answered_by
       FROM claim_silence_windows window
       JOIN artwork_claim_requests claim ON claim.id = window.claim_request_id
       JOIN keeper_pieces keeper ON keeper.id = window.keeper_piece_id
       LEFT JOIN registry_maintenance_events event
         ON event.idempotency_key = 'silence-pass:' || window.id
       LEFT JOIN artwork_transfer_intents intent ON intent.maintenance_event_id = event.id
       LEFT JOIN user prior ON prior.id = intent.expected_from_user_id
       LEFT JOIN user claimant ON claimant.id = intent.target_user_id
      WHERE window.id = ?1 AND (window.status = 'passed' OR event.id IS NOT NULL)`,
  ).bind(windowId).first();
  if (!row) return { checked: 0, sent: 0 };
  const title = await pieceTitle(env, row.piece_id);
  const link = pieceLink(env, { pieceId: row.piece_id, publicCode: row.public_code });
  const letGoBy = row.answered_by === ADRIAN_ACTOR.userId ? ADRIAN_ACTOR
    : row.answered_by && row.answered_by !== SILENCE_PASS_ACTOR.userId ? { userId: row.answered_by } : null;
  let sent = 0;
  if (row.steward_email) {
    const result = await sendDurableDelivery(db, env, {
      windowId, kind: 'completion_steward', to: row.steward_email,
      message: passEmail(title, 'steward', link, letGoBy), now,
    });
    if (result.sent && !result.replayed) sent += 1;
  }
  const claimantEmail = row.requester_email || row.claimant_email;
  if (claimantEmail) {
    const result = await sendDurableDelivery(db, env, {
      windowId, kind: 'completion_claimant', to: claimantEmail,
      message: passEmail(title, 'claimant', link, letGoBy), now,
    });
    if (result.sent && !result.replayed) sent += 1;
  }
  return { checked: 1, sent };
}

async function retryInitialDelivery(db, env, windowId, now) {
  const row = await db.prepare(
    `SELECT keeper.keeper_user_id, keeper.piece_id, keeper.public_code
       FROM claim_silence_windows window
       JOIN keeper_pieces keeper ON keeper.id = window.keeper_piece_id
      WHERE window.id = ?1 AND window.status IN ('open', 'reminded')`,
  ).bind(windowId).first();
  if (!row) return { sent: false };
  return sendInitialSilenceNotice(db, env, {
    windowId, keeperUserId: row.keeper_user_id,
    pieceId: row.piece_id, publicCode: row.public_code,
  }, now);
}

/**
 * Bounded, cursor-based sweep for the existing closed service runner.
 * @param {object} env
 * @param {{now: string, cursor?: string, limit?: number}} options
 */
export async function runClaimSilenceSweep(env, { now, cursor = '', limit = 25 } = {}) {
  if (!validIso(now)) throw new Error('invalid_silence_timestamp');
  const boundedLimit = Math.max(1, Math.min(50, Number.isSafeInteger(limit) ? limit : 25));
  let rows;
  try {
    rows = await env.DB.prepare(
    `SELECT window.id, window.keeper_piece_id, window.status
       FROM claim_silence_windows window
      WHERE window.id > ?1
        AND (window.status IN ('open', 'reminded') OR (
          -- moved by silence, or by a yes: that window is 'superseded' and its
          -- own transfer event tells it from a request that was only closed
          (window.status = 'passed' OR (window.status = 'superseded' AND EXISTS (
            SELECT 1 FROM registry_maintenance_events event
             WHERE event.idempotency_key = 'silence-pass:' || window.id
          ))) AND (
            NOT EXISTS (SELECT 1 FROM claim_silence_deliveries delivery
              WHERE delivery.window_id = window.id AND delivery.kind = 'completion_steward')
            OR NOT EXISTS (SELECT 1 FROM claim_silence_deliveries delivery
              WHERE delivery.window_id = window.id AND delivery.kind = 'completion_claimant')
          )
        ))
      ORDER BY window.id LIMIT ?2`,
    ).bind(cursor, boundedLimit + 1).all();
  } catch (error) {
    if (missingInfrastructure(error)) {
      return {
        checked: 0, remindersSent: 0, passed: 0, completionSent: 0, nextCursor: null,
        unavailable: true,
      };
    }
    throw error;
  }
  const candidates = rows?.results ?? [];
  const page = candidates.slice(0, boundedLimit);
  let remindersSent = 0;
  let passed = 0;
  let completionSent = 0;
  for (const row of page) {
    if (row.status === 'passed' || row.status === 'superseded') {
      completionSent += (await retryCompletionDeliveries(env.DB, env, row.id, now)).sent;
    } else {
      await retryInitialDelivery(env.DB, env, row.id, now);
      const result = await evaluateSilence(env.DB, env, {
        keeperPieceId: row.keeper_piece_id,
      }, now);
      remindersSent += Number(result.remindersSent || 0);
      if (result.status === 'passed') passed += 1;
    }
  }
  return {
    checked: page.length, remindersSent, passed, completionSent,
    nextCursor: candidates.length > boundedLimit ? page.at(-1)?.id || null : null,
  };
}

/**
 * The steward's active refusal, the one genuinely human case: mark the window
 * refused, decline the claim, and surface it to Adrian's maintenance desk as
 * a 'claim_refusal_review' registry maintenance event (017's table). The
 * caller must have authenticated the steward; this verifies they are the
 * current keeper, or its second keeper answering someone else's claim, before
 * acting. Idempotent. `byAdrian` is Adrian's own answer, from the letter sent
 * after the keeper's thirty silent days. `claimRequestId` answers one request
 * and leaves any other open.
 */
export async function refuseSilencePass(db, env, input, now) {
  if (!validIso(now)) throw new Error('invalid_silence_timestamp');
  const byAdrian = input?.byAdrian === true;
  const stewardUserId = byAdrian ? ADRIAN_ACTOR.userId : requiredId(input?.stewardUserId, 'invalid_steward_user');
  const noteValue = typeof input?.note === 'string' ? input.note.trim() : '';
  const note = noteValue ? noteValue.slice(0, 500) : null;
  let piece;
  let windows;
  try {
    piece = await loadPiece(db, input);
    if (!piece) return { status: 'none' };
    windows = await activeWindows(db, piece.id);
  } catch (error) {
    if (missingInfrastructure(error)) return { status: 'unavailable' };
    throw error;
  }
  if (!piece.claimed_at || piece.released_at) return { status: 'not_steward' };
  if (input?.claimRequestId) windows = windows.filter((window) => window.claim_id === input.claimRequestId);
  if (!byAdrian && piece.keeper_user_id !== stewardUserId) {
    if (!await isSecondKeeper({ DB: db }, piece.id, stewardUserId)) return { status: 'not_steward' };
    windows = windows.filter((window) => window.requester_user_id !== stewardUserId);
  }
  if (windows.length === 0) return { status: 'none' };

  const stewardEmail = (await stewardEmailFor(db, stewardUserId))
    || `${stewardUserId}@account.invalid`;
  const ends = pieceIsKeyEnabled();
  let refused = 0;
  for (const window of windows) {
    const fingerprint = await maintenanceMutationFingerprint({
      operation: 'claim_refusal_review',
      windowId: window.window_id,
      claimRequestId: window.claim_id,
      keeperPieceId: piece.id,
    });
    const reason = note
      ? `claim_refusal_review: the current steward refused the passing. ${note}`.slice(0, 500)
      : 'claim_refusal_review: the current steward refused the passing. Needs review by Adrian.';
    const statements = [
      db.prepare(
        `UPDATE claim_silence_windows
            SET status = 'refused', refused_at = ?2, refusal_note = ?3
          WHERE id = ?1 AND status IN ('open', 'reminded')`,
      ).bind(window.window_id, now, note),
      db.prepare(
        `UPDATE artwork_claim_requests
            SET status = 'declined', resolved_at = ?2, resolved_by_user_id = ?3
          WHERE id = ?1 AND status = 'pending'`,
      ).bind(window.claim_id, now, stewardUserId),
      // A no is the whole answer once the piece is the key (canon G74): it ends
      // here, and the person who asked is told, instead of going to Adrian.
      ...(ends ? [] : [db.prepare(
        `INSERT INTO registry_maintenance_events
           (id, idempotency_key, event_type, keeper_piece_id, artwork_id,
            administrator_user_id, administrator_email, reason, before_json,
            after_json, outcome, related_record_id, mutation_fingerprint, created_at)
         SELECT ?1, ?2, 'claim_refusal_review', ?3, ?4, ?5, ?6, ?7, ?8, ?9,
                'succeeded', ?10, ?11, ?12
          WHERE NOT EXISTS (
            SELECT 1 FROM registry_maintenance_events WHERE idempotency_key = ?2
          )`,
      ).bind(
        `rme-${crypto.randomUUID()}`, `claim-refusal:${window.window_id}`,
        piece.id, piece.piece_id, stewardUserId, stewardEmail, reason,
        JSON.stringify({ windowId: window.window_id, status: window.window_status }),
        JSON.stringify({ windowId: window.window_id, status: 'refused' }),
        window.claim_id, fingerprint, now,
      )]),
    ];
    if (typeof db.batch === 'function') {
      const [windowResult] = await db.batch(statements);
      refused += Number(windowResult?.meta?.changes ?? 0);
    } else {
      for (const statement of statements) await statement.run();
      refused += 1;
    }
    if (ends && window.requester_email) {
      await sendRegistryEmail(env, {
        to: window.requester_email,
        ...refusedEmail(await pieceTitle(env, piece.piece_id), byAdrian),
        idempotencyKey: deliveryKey(window.window_id, 'refused-claimant'),
      });
    }
  }
  return { status: 'refused', windows: refused };
}

/**
 * The keeper's other answer: let the piece go to the person who asked, now,
 * without waiting out the thirty days. The caller must have authenticated the
 * keeper; this verifies they still hold the piece. The oldest open request is
 * the one answered, the same one the silence itself would have passed.
 * `byAdrian` is the same yes from Adrian, once the keeper has stayed silent.
 */
export async function letGoToClaimant(db, env, input, now) {
  if (!validIso(now)) throw new Error('invalid_silence_timestamp');
  const byAdrian = input?.byAdrian === true;
  const stewardUserId = byAdrian ? null : requiredId(input?.stewardUserId, 'invalid_steward_user');
  let piece;
  let windows;
  try {
    piece = await loadPiece(db, input);
    if (!piece) return { status: 'none' };
    windows = await activeWindows(db, piece.id);
  } catch (error) {
    if (missingInfrastructure(error)) return { status: 'unavailable' };
    throw error;
  }
  if ((!byAdrian && piece.keeper_user_id !== stewardUserId) || !piece.claimed_at || piece.released_at) {
    return { status: 'not_steward' };
  }
  // A hand-over names the one request it answers.
  if (input?.claimRequestId) windows = windows.filter((window) => window.claim_id === input.claimRequestId);
  if (windows.length === 0) return { status: 'none' };
  const letGoBy = byAdrian ? ADRIAN_ACTOR : {
    userId: stewardUserId,
    email: (await stewardEmailFor(db, stewardUserId)) || `${stewardUserId}@account.invalid`,
  };
  return executeSilencePass(db, env, { piece, window: windows[0], letGoBy }, now);
}
