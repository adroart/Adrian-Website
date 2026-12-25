/**
 * Holds a counted original while one buyer pays for it (migration 074), so two
 * buyers cannot both pay for the same piece.
 * Which prices are for such a piece: shopPieces.js.
 */

/** Stripe's shortest payment page is 30 minutes; one more covers the trip there. */
export const CHECKOUT_SECONDS = 31 * 60;
/** The hold outlasts the page, so a payment in its last minute is recorded first. */
export const HOLD_SECONDS = CHECKOUT_SECONDS + 30 * 60;

const nowSeconds = () => Math.floor(Date.now() / 1000);

/**
 * Holds every piece for this checkout, or none of them.
 * Returns { ok: true } or { ok: false, title } naming the piece that is taken.
 * The insert is one statement, so two buyers cannot both take the last one.
 */
export async function holdPieces(db, pieces, token) {
  const now = nowSeconds();
  for (const piece of pieces) {
    const result = await db.prepare(
      `INSERT INTO shop_holds (original_id, token, expires_at)
       SELECT original.id, ?1, ?2
         FROM physical_originals AS original
        WHERE original.artwork_id = ?3 AND original.size = ?4 AND original.status = 'available'
          AND NOT EXISTS (SELECT 1 FROM shop_holds AS held
                           WHERE held.original_id = original.id AND held.expires_at > ?5)
        ORDER BY original.id
        LIMIT ?6
       ON CONFLICT(original_id) DO UPDATE
          SET token = excluded.token, session_id = NULL, expires_at = excluded.expires_at
        WHERE shop_holds.expires_at <= ?5`,
    ).bind(token, now + HOLD_SECONDS, piece.artworkId, piece.size, now, piece.quantity).run();
    if ((result?.meta?.changes ?? 0) !== piece.quantity) {
      await releaseHold(db, token);
      return { ok: false, title: piece.title };
    }
  }
  return { ok: true };
}

export async function releaseHold(db, token) {
  await db.prepare('DELETE FROM shop_holds WHERE token = ?1').bind(token).run();
}

export async function nameHoldSession(db, token, sessionId) {
  await db.prepare('UPDATE shop_holds SET session_id = ?1 WHERE token = ?2').bind(sessionId, token).run();
}

/**
 * A buyer who came back from the payment page may start again. Their old page is
 * closed at Stripe first: while it could still be paid, its piece stays held.
 */
export async function giveUpEarlierCheckout(env, sessionId) {
  if (typeof sessionId !== 'string' || !/^cs_\w+$/.test(sessionId)) return;
  const hold = await env.DB.prepare('SELECT token FROM shop_holds WHERE session_id = ?1 LIMIT 1')
    .bind(sessionId).first();
  if (!hold) return;
  const closed = await fetch(`https://api.stripe.com/v1/checkout/sessions/${sessionId}/expire`, {
    method: 'POST', headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}` },
  });
  if (closed.ok) await releaseHold(env.DB, hold.token);
}

/**
 * The payment page was completed: the originals leave the shop as reserved.
 * Adrian marks them collected, or available again after a refund, in the studio.
 */
export async function reserveHeldPieces(db, token) {
  await db.prepare(
    `UPDATE physical_originals SET status = 'reserved', updated_at = unixepoch()
      WHERE status = 'available'
        AND id IN (SELECT original_id FROM shop_holds WHERE token = ?1)`,
  ).bind(token).run();
}

/** A bank payment was refused in the end, so nobody bought these. */
export async function returnReservedPieces(db, token) {
  await db.prepare(
    `UPDATE physical_originals SET status = 'available', updated_at = unixepoch()
      WHERE status = 'reserved'
        AND id IN (SELECT original_id FROM shop_holds WHERE token = ?1)`,
  ).bind(token).run();
  await releaseHold(db, token);
}
