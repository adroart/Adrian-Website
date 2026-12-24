/**
 * Rehearsal parts A and B, driven by scripts/rehearsal-chain.mjs (it passes in
 * its helpers; this file does nothing when run on its own).
 *
 *   A. Passing a piece from one keeper to another, through every implemented
 *      path: the recipient-verified caretaker passing (create, resend, cancel,
 *      expiry, wrong receiver, accept), the artist's governed steward transfer,
 *      and the contested-claim refusal. What the old and the new keeper can
 *      and cannot see afterwards, and what happens to piece_lights.hidden_at.
 *   B. A practice sale through to the registry: invoice, recorded payment,
 *      verified sale, invitation, redemption, keeper registration.
 *
 * Everything goes through the real HTTP functions so the database triggers
 * run. The only direct database writes are the ones named in a comment at the
 * place they happen, each because no endpoint exists for it.
 *
 * Mail is off in this local run: RESEND_API_KEY is not in the throwaway
 * `.dev.vars`, so every send in the functions takes the `email_not_configured`
 * branch and nothing leaves the machine. Checks P1 and SA7 assert that.
 */
import { createHmac } from 'node:crypto';

const PRIVATE = {
  journal: 'PASSING-S-JOURNAL-MARKER 31',
  note: 'PASSING-S-NOTE-MARKER Elm Street',
};

export async function passingRehearsal(h) {
  const { call, Actor, check, record, rand, secrets, admin, anon, keeperA, keeperB, keeperC, plain } = h;
  const rows = (sql, ...args) => h.dbAll(sql, ...args);
  const text = (...parts) => parts.map((p) => (typeof p === 'string' ? p : JSON.stringify(p))).join(' ');

  // ------------------------------------------------------------- actors
  const S = new Actor('sender S', 'sender-s@rehearsal.invalid', 'Sasha Rehearsal');
  const R = new Actor('receiver R', 'receiver-r@rehearsal.invalid', 'Ravi Rehearsal');
  const W = new Actor('wrong receiver W', 'wrong-w@rehearsal.invalid', 'Wren Rehearsal');
  const U = new Actor('unverified U', 'unverified-u@rehearsal.invalid', 'Uma Rehearsal');
  for (const actor of [S, R, W, U]) await h.signUp(actor);
  h.markVerified([S.email, R.email, W.email]); // U stays unverified on purpose
  const authId = (actor) => rows('SELECT id FROM user WHERE email = ?', actor.email)[0]?.id;
  const appId = (actor) => rows('SELECT id FROM users WHERE email = ?', actor.email)[0]?.id;
  const ids = { S: authId(S), R: authId(R), W: authId(W), U: authId(U) };
  check('P0', 'four synthetic accounts for the passing (sender, receiver, wrong receiver, unverified)',
    Object.values(ids).every(Boolean), JSON.stringify(Object.keys(ids)));

  // ------------------------------------------------- the piece, held by S
  const piece = await h.issueQualified('ZZ-903', 'NON-PRODUCTION Passing Rehearsal Piece');
  const { publicCode, ownershipCode, keeperPieceId } = piece;
  const bound = await call(S, 'POST', '/api/keeper/bind', { publicCode, ownershipCode });
  await h.activatePlate(keeperPieceId);
  check('P0', 'ZZ-903 issued, qualified, bound to S and its plate activated',
    piece.qualified && bound.status === 200 && bound.json?.ok === true, `bind ${bound.status} ${bound.json?.error || ''}`);

  // S's private material and public choices, all through endpoints except the
  // profile row (no endpoint writes a birth profile; the existing chain seeds
  // it the same way).
  const seedProfile = (actor, birth) => {
    const db = h.localDb();
    db.prepare(`INSERT OR REPLACE INTO profiles (user_id, birth_date, birth_time, birth_place_label, lat, lng, tz_id, computed_json)
      VALUES (?, ?, '09:00', 'Rehearsal Passing Birthplace', 1.5, 2.5, 'UTC', '{}')`).run(appId(actor), birth);
    db.close();
  };
  // Both birthdays are today (UTC month and day), so the yearly intention's
  // birthday window is open for each of them in the passing-rules checks.
  const birthToday = (year) => `${year}-${new Date().toISOString().slice(5, 10)}`;
  seedProfile(S, birthToday('1980'));
  seedProfile(R, birthToday('1985'));
  // The 30 second grace before a yearly intention can lock is real. The
  // rehearsal moves the written time back instead of waiting (no endpoint
  // writes created_at), then confirms through the endpoint.
  const lockMotivation = async (actor, body) => {
    const made = await call(actor, 'POST', '/api/keeper/intention', {
      pieceId: 'ZZ-903', editionNumber: 0, action: 'compose', kind: 'motivation', body,
    });
    const intentionId = made.json?.intention?.id;
    if (intentionId) {
      const db = h.localDb();
      db.prepare('UPDATE keeper_intentions SET created_at = ? WHERE id = ?')
        .run(new Date(Date.now() - 5 * 60 * 1000).toISOString(), intentionId);
      db.close();
    }
    const locked = intentionId
      ? await call(actor, 'POST', '/api/keeper/intention', { pieceId: 'ZZ-903', editionNumber: 0, action: 'confirm', intentionId })
      : null;
    return { made, locked, intentionId };
  };
  const journal = await call(S, 'POST', '/api/keeper/intention', {
    pieceId: 'ZZ-903', editionNumber: 0, action: 'compose', kind: 'journal', body: PRIVATE.journal,
  });
  const note = await call(S, 'PUT', '/api/keeper/piece', { publicCode, currentDisplayLocation: PRIVATE.note });
  const personName = { shareDerivedChart: false, shareFace: false, shareName: true, shareIntention: false, shareBusiness: false, shareMission: false };
  const sPriv = await call(S, 'PUT', '/api/collector/privacy', {
    person: personName, piece: { keeperPieceId, shareCity: true, cityId: 'denpasar-id' },
  });
  const message = await call(admin, 'POST', '/api/admin/artworks/ZZ-903/message', {
    keeperPieceId, body: 'PASSING-ARTIST-MESSAGE-MARKER',
  });
  const messageS = await call(S, 'GET', `/api/keeper/message?publicCode=${publicCode}`);
  check('P0', 'S writes a journal line and a private note, shares city and name; the artist leaves a sealed message that S opens',
    journal.status === 200 && note.status === 200 && sPriv.status === 200
      && message.status < 300 && messageS.json?.message?.firstReveal === true,
    `journal ${journal.status} note ${note.status} privacy ${sPriv.status} message ${message.status} reveal ${messageS.json?.message?.firstReveal}`);
  const atlasPlaced = h.findIdentity((await call(anon, 'GET', '/api/atlas')).json?.state, publicCode)[0];
  check('P0', 'before the passing the Atlas places ZZ-903 at S\'s city and names S',
    atlasPlaced?.status === 'registered' && atlasPlaced.city?.id === 'denpasar-id' && atlasPlaced.placedBy === S.name,
    JSON.stringify({ status: atlasPlaced?.status, city: atlasPlaced?.city?.id, placedBy: atlasPlaced?.placedBy }));

  // The light: the lighting site's own writer (real module) seeds the row, then
  // S hides it. Without that repo the row is written directly.
  const staffEmail = 'lw-staff@rehearsal.invalid';
  const staffAdd = await call(admin, 'POST', '/api/admin/staff', { email: staffEmail, role: 'worker' });
  check('P0', 'a staff row (worker) is added through the staff endpoint for the lighting-site staff reader',
    staffAdd.status === 200, `${staffAdd.status} ${staffAdd.json?.error || ''}`);
  const manifest = {
    staffEmail, removedStaffEmail: 'table-admin@rehearsal.invalid', worker: 'worker@rehearsal.invalid',
    base: h.BASE, dbPath: h.dbPath(), publicCode, artworkId: 'ZZ-903', keeperPieceId,
    sender: { userId: ids.S, email: S.email, name: S.name },
    receiver: { userId: ids.R, email: R.email, name: R.name },
    wrong: { userId: ids.W, email: W.email },
    markers: { journal: PRIVATE.journal, note: PRIVATE.note },
  };
  await h.crossSite('seed', manifest);
  if (!rows('SELECT 1 AS x FROM piece_lights WHERE public_code = ?', publicCode).length) {
    const db = h.localDb(); // no endpoint writes piece_lights; the lighting repo was not available
    db.prepare('INSERT INTO piece_lights (public_code, look_name, colors, updated_at, hidden_at) VALUES (?, ?, ?, ?, NULL)')
      .run(publicCode, 'Passing Dusk', JSON.stringify(['#ff8800', '#220044']), Date.now());
    db.close();
    record('P0', 'light row written directly because the lighting repo is absent', 'finding', 'cross-site seed skipped');
  }
  const hide = await call(S, 'POST', '/api/keeper/light', { publicCode, hidden: true });
  const lightBefore = rows('SELECT look_name, hidden_at, updated_at FROM piece_lights WHERE public_code = ?', publicCode)[0];
  check('P0', 'S hides the light; piece_lights.hidden_at is set and the public record loses it',
    hide.status === 200 && Number.isFinite(Number(lightBefore?.hidden_at))
      && !('light' in ((await call(anon, 'GET', `/api/registry/${publicCode}`)).json || {})),
    `hide ${hide.status} hidden_at ${lightBefore?.hidden_at}`);

  // ---------------------------------------------- P1 create and its guards
  const passBody = (extra = {}) => ({
    action: 'create', keeperPieceId, recipientEmail: R.email, confirmedRecipientEmail: R.email,
    transferKind: 'gift', idempotencyKey: `pass-${rand(8)}`, ...extra,
  });
  const keyA = `pass-${rand(8)}`;
  const createA = await call(S, 'POST', '/api/keeper/passing', passBody({ idempotencyKey: keyA }));
  const passA = createA.json?.passing;
  check('P1', 'S starts a passing to R (create, kind gift): pending, invitation not delivered because mail is off',
    createA.status === 200 && passA?.status === 'pending' && passA?.deliveryStatus === 'failed' && createA.json?.replayed === false,
    `status ${createA.status} ${createA.json?.error || ''} delivery ${passA?.deliveryStatus}`);
  const rowA = rows('SELECT delivery_status, delivery_error, token_hash FROM caretaker_passing_requests WHERE id = ?', passA?.id)[0];
  check('P1', 'mail is stubbed by absence of RESEND_API_KEY: delivery_error is email_not_configured and the token is stored only as a hash',
    rowA?.delivery_error === 'email_not_configured' && /^[0-9a-f]{64}$/.test(rowA?.token_hash || '') && !createA.text.includes(rowA.token_hash),
    `error ${rowA?.delivery_error}`);
  const tokenFor = (id) => createHmac('sha256', secrets.REGISTRY_STEP_UP_SECRET).update(`caretaker-passing:v1:${id}`).digest('hex');
  const replay = await call(S, 'POST', '/api/keeper/passing', passBody({ idempotencyKey: keyA }));
  check('P1', 'retrying the same create returns the same passing with replayed true',
    replay.status === 200 && replay.json?.replayed === true && replay.json?.passing?.id === passA?.id, `status ${replay.status}`);
  const conflict = await call(S, 'POST', '/api/keeper/passing', passBody({ idempotencyKey: keyA, transferKind: 'sale' }));
  check('P1', 'the same key with a changed body is refused (409 idempotency_conflict)', conflict.status === 409 && conflict.json?.error === 'idempotency_conflict', `${conflict.status} ${conflict.json?.error}`);
  const second = await call(S, 'POST', '/api/keeper/passing', passBody());
  check('P1', 'a second pending passing for the same piece is refused (409 passing_already_pending)', second.status === 409 && second.json?.error === 'passing_already_pending', `${second.status} ${second.json?.error}`);
  const toSelf = await call(S, 'POST', '/api/keeper/passing', passBody({ recipientEmail: S.email, confirmedRecipientEmail: S.email }));
  const noReadback = await call(S, 'POST', '/api/keeper/passing', passBody({ confirmedRecipientEmail: W.email }));
  const badKind = await call(S, 'POST', '/api/keeper/passing', passBody({ transferKind: 'inheritance' }));
  const giftValue = await call(S, 'POST', '/api/keeper/passing', passBody({ declaredValueRaw: '100', declaredValueMethod: 'paid' }));
  const notKeeper = await call(W, 'POST', '/api/keeper/passing', passBody({ recipientEmail: W.email, confirmedRecipientEmail: W.email }));
  const anonCreate = await call(anon, 'POST', '/api/keeper/passing', passBody());
  check('P1', 'refused: to oneself 409, wrong read-back 400, kind other than sale or gift 400, a value on a gift 400, a non-keeper 403, anonymous 401',
    toSelf.status === 409 && noReadback.status === 400 && badKind.status === 400 && giftValue.status === 400
      && notKeeper.status === 403 && anonCreate.status === 401,
    [toSelf, noReadback, badKind, giftValue, notKeeper, anonCreate].map((r) => r.status).join(','));
  const resend = await call(S, 'POST', '/api/keeper/passing', { action: 'resend', passingId: passA?.id });
  const resendW = await call(W, 'POST', '/api/keeper/passing', { action: 'resend', passingId: passA?.id });
  check('P1', 'the sender can resend (200, still not delivered); another account cannot (404)',
    resend.status === 200 && resend.json?.passing?.deliveryStatus === 'failed' && resendW.status === 404, `${resend.status} ${resendW.status}`);
  const senderView = await call(S, 'GET', `/api/keeper/passing?keeperPieceId=${keeperPieceId}`);
  check('P1', 'the sender reads the passing for their piece', senderView.json?.passing?.id === passA?.id && senderView.json?.passing?.status === 'pending');

  // ------------------------------------------------ P2 wrong receivers
  const tokenA = tokenFor(passA?.id);
  const inspect = (actor, token = tokenA) => call(actor, 'GET', `/api/keeper/passing?token=${token}`);
  const wInspect = await inspect(W);
  const wAccept = await call(W, 'POST', '/api/keeper/passing', { action: 'accept', token: tokenA });
  const sAccept = await call(S, 'POST', '/api/keeper/passing', { action: 'accept', token: tokenA });
  const anonAccept = await call(anon, 'POST', '/api/keeper/passing', { action: 'accept', token: tokenA });
  const badToken = await call(R, 'POST', '/api/keeper/passing', { action: 'accept', token: 'f'.repeat(64) });
  const rInspect = await inspect(R);
  check('P2', 'wrong receiver W: inspect and accept refused (403 recipient_mismatch); the sender cannot accept their own passing (403); anonymous 401; an unknown token 404; the true receiver can inspect',
    wInspect.status === 403 && wAccept.status === 403 && wAccept.json?.error === 'recipient_mismatch'
      && sAccept.status === 403 && anonAccept.status === 401 && badToken.status === 404 && rInspect.status === 200,
    [wInspect, wAccept, sAccept, anonAccept, badToken, rInspect].map((r) => r.status).join(','));
  const stillS = rows('SELECT keeper_user_id FROM keeper_pieces WHERE id = ?', keeperPieceId)[0];
  check('P2', 'none of those changed custody (S still keeps ZZ-903)', stillS?.keeper_user_id === ids.S);

  // ------------------------------------------------------ P3 cancel
  const cancelW = await call(W, 'POST', '/api/keeper/passing', { action: 'cancel', passingId: passA?.id });
  const cancel = await call(S, 'POST', '/api/keeper/passing', { action: 'cancel', passingId: passA?.id });
  const cancelAgain = await call(S, 'POST', '/api/keeper/passing', { action: 'cancel', passingId: passA?.id });
  const acceptCancelled = await call(R, 'POST', '/api/keeper/passing', { action: 'accept', token: tokenA });
  check('P3', 'cancel: another account 404; the sender 200; again 200 replayed; the receiver then cannot accept (409 passing_not_pending); custody unchanged',
    cancelW.status === 404 && cancel.status === 200 && cancel.json?.status === 'cancelled'
      && cancelAgain.status === 200 && cancelAgain.json?.replayed === true
      && acceptCancelled.status === 409 && acceptCancelled.json?.error === 'passing_not_pending'
      && rows('SELECT keeper_user_id FROM keeper_pieces WHERE id = ?', keeperPieceId)[0]?.keeper_user_id === ids.S,
    [cancelW, cancel, cancelAgain, acceptCancelled].map((r) => r.status).join(','));

  // --------------------------------------------- P4 unverified receiver
  const createU = await call(S, 'POST', '/api/keeper/passing', passBody({ recipientEmail: U.email, confirmedRecipientEmail: U.email }));
  const tokenU = tokenFor(createU.json?.passing?.id);
  const uAccept = await call(U, 'POST', '/api/keeper/passing', { action: 'accept', token: tokenU });
  check('P4', 'a receiver whose email is not verified cannot accept (403 recipient_mismatch)',
    createU.status === 200 && uAccept.status === 403 && uAccept.json?.error === 'recipient_mismatch', `create ${createU.status} accept ${uAccept.status} ${uAccept.json?.error || ''}`);
  await call(S, 'POST', '/api/keeper/passing', { action: 'cancel', passingId: createU.json?.passing?.id });

  // ------------------------------------------------------ P5 expiry
  const createC = await call(S, 'POST', '/api/keeper/passing', passBody());
  const tokenC = tokenFor(createC.json?.passing?.id);
  {
    // The 30-day clock is read from the server; no endpoint moves it, so the
    // expiry date of this one throwaway request is set in the past directly.
    const db = h.localDb();
    db.prepare('UPDATE caretaker_passing_requests SET expires_at = ? WHERE id = ?')
      .run(new Date(Date.now() - 86_400_000).toISOString(), createC.json?.passing?.id);
    db.close();
  }
  const expiredAccept = await call(R, 'POST', '/api/keeper/passing', { action: 'accept', token: tokenC });
  const expiredView = await call(S, 'GET', `/api/keeper/passing?keeperPieceId=${keeperPieceId}`);
  check('P5', 'an expired passing cannot be accepted (410 passing_expired) and reads as expired to the sender; custody unchanged',
    expiredAccept.status === 410 && expiredAccept.json?.error === 'passing_expired' && expiredView.json?.passing?.status === 'expired'
      && rows('SELECT keeper_user_id FROM keeper_pieces WHERE id = ?', keeperPieceId)[0]?.keeper_user_id === ids.S,
    `accept ${expiredAccept.status} view ${expiredView.json?.passing?.status}`);

  // ------------------------------------------------ P13 the receiver declines
  const typesBeforeDecline = ((await call(anon, 'GET', `/api/lineage/${publicCode}`)).json?.events || []).map((e) => e.eventType).join(',');
  const createE = await call(S, 'POST', '/api/keeper/passing', passBody());
  const passE = createE.json?.passing;
  const tokenE = tokenFor(passE?.id);
  const declineW = await call(W, 'POST', '/api/keeper/passing', { action: 'decline', token: tokenE });
  const declineS = await call(S, 'POST', '/api/keeper/passing', { action: 'decline', token: tokenE });
  const declineU = await call(U, 'POST', '/api/keeper/passing', { action: 'decline', token: tokenE });
  const declineAnon = await call(anon, 'POST', '/api/keeper/passing', { action: 'decline', token: tokenE });
  const declineBad = await call(R, 'POST', '/api/keeper/passing', { action: 'decline', token: 'f'.repeat(64) });
  const stillPending = rows('SELECT status FROM caretaker_passing_requests WHERE id = ?', passE?.id)[0]?.status;
  check('P13', 'decline refused for anyone but the named, verified receiver: W 403, the sender 403, an unverified account 403, anonymous 401, an unknown token 404; the passing is still pending',
    createE.status === 200 && declineW.status === 403 && declineS.status === 403 && declineU.status === 403
      && declineAnon.status === 401 && declineBad.status === 404 && stillPending === 'pending',
    [createE, declineW, declineS, declineU, declineAnon, declineBad].map((r) => r.status).join(',') + ` ${stillPending}`);
  const declineR = await call(R, 'POST', '/api/keeper/passing', { action: 'decline', token: tokenE });
  const declineRAgain = await call(R, 'POST', '/api/keeper/passing', { action: 'decline', token: tokenE });
  const acceptDeclined = await call(R, 'POST', '/api/keeper/passing', { action: 'accept', token: tokenE });
  const cancelDeclined = await call(S, 'POST', '/api/keeper/passing', { action: 'cancel', passingId: passE?.id });
  const senderSees = await call(S, 'GET', `/api/keeper/passing?keeperPieceId=${keeperPieceId}`);
  const receiverSees = await inspect(R, tokenE);
  check('P13', 'R declines (200, declined, not a replay); the same decline again is a replay (200); accepting afterwards is refused (409 passing_not_pending); the sender cannot cancel it as if pending (409); the sender reads declined',
    declineR.status === 200 && declineR.json?.passing?.status === 'declined' && declineR.json?.replayed === false
      && declineRAgain.status === 200 && declineRAgain.json?.replayed === true && declineRAgain.json?.passing?.status === 'declined'
      && acceptDeclined.status === 409 && acceptDeclined.json?.error === 'passing_not_pending'
      && cancelDeclined.status === 409 && senderSees.json?.passing?.status === 'declined'
      && receiverSees.json?.passing?.status === 'declined',
    [declineR, declineRAgain, acceptDeclined, cancelDeclined].map((r) => `${r.status}${r.json?.error ? ':' + r.json.error : ''}`).join(' ') + ` sender sees ${senderSees.json?.passing?.status}`);
  const afterDecline = rows('SELECT keeper_user_id, steward_version FROM keeper_pieces WHERE id = ?', keeperPieceId)[0];
  const declineRow = rows('SELECT status, cancelled_at, transfer_intent_id FROM caretaker_passing_requests WHERE id = ?', passE?.id)[0];
  check('P13', 'custody is unchanged by a decline (S still keeps ZZ-903, no transfer intent, no receipt for it, no new lineage event)',
    afterDecline?.keeper_user_id === ids.S && declineRow?.transfer_intent_id === null && Boolean(declineRow?.cancelled_at)
      && rows('SELECT COUNT(*) AS n FROM artwork_transfer_intents WHERE keeper_piece_id = ?', keeperPieceId)[0].n === 0
      && (await call(anon, 'GET', `/api/lineage/${publicCode}`)).json?.events?.map((e) => e.eventType).join(',') === typesBeforeDecline,
    JSON.stringify({ afterDecline, declineRow }));

  // ------------------------------------------- the real passing, before
  const createD = await call(S, 'POST', '/api/keeper/passing', passBody({ transferKind: 'sale', declaredValueRaw: 'USD 100', declaredValueMethod: 'paid' }));
  const passD = createD.json?.passing;
  const tokenD = tokenFor(passD?.id);
  check('P5', 'a new passing after the expired one, and after the declined one, is allowed (kind sale, declared value kept private)',
    createD.status === 200 && passD?.status === 'pending', `${createD.status} ${createD.json?.error || ''}`);
  const lineageBefore = await call(anon, 'GET', `/api/lineage/${publicCode}`);
  const typesBefore = (lineageBefore.json?.events || []).map((e) => e.eventType);
  await h.crossSite('before', manifest);
  const sMotivation = await lockMotivation(S, 'PASSING-S-MOTIVATION-MARKER');
  check('P0', 'S sets this year\'s yearly intention (written, then locked through the endpoint)',
    sMotivation.made.status === 200 && sMotivation.locked?.status === 200 && sMotivation.locked?.json?.intention?.state === 'locked',
    `compose ${sMotivation.made.status} ${sMotivation.made.json?.error || ''} confirm ${sMotivation.locked?.status} ${sMotivation.locked?.json?.error || ''}`);

  // ----------------------------------------------------------- accept
  const accept = await call(R, 'POST', '/api/keeper/passing', { action: 'accept', token: tokenD });
  check('P6', 'R (verified, the named recipient) accepts: 200, accepted, not a replay',
    accept.status === 200 && accept.json?.passing?.status === 'accepted' && accept.json?.replayed === false, `${accept.status} ${accept.json?.error || ''}`);
  const acceptAgain = await call(R, 'POST', '/api/keeper/passing', { action: 'accept', token: tokenD });
  const wAfter = await call(W, 'POST', '/api/keeper/passing', { action: 'accept', token: tokenD });
  const sAfter = await call(S, 'POST', '/api/keeper/passing', { action: 'accept', token: tokenD });
  const cancelAfter = await call(S, 'POST', '/api/keeper/passing', { action: 'cancel', passingId: passD?.id });
  check('P6', 'accepting again is a safe replay (200, replayed true); W 403; the old keeper cannot accept (403) or cancel (409); one transfer receipt exists',
    acceptAgain.status === 200 && acceptAgain.json?.replayed === true && wAfter.status === 403 && sAfter.status === 403
      && cancelAfter.status === 409 && rows('SELECT COUNT(*) AS n FROM artwork_transfer_receipts r JOIN artwork_transfer_intents i ON i.id = r.transfer_intent_id WHERE i.keeper_piece_id = ?', keeperPieceId)[0].n === 1,
    [acceptAgain, wAfter, sAfter, cancelAfter].map((r) => r.status).join(','));
  const senderNotice = rows('SELECT sender_notice_status, sender_notice_error FROM caretaker_passing_requests WHERE id = ?', passD?.id)[0];
  check('P6', 'the notice to the sender is not sent (mail off) and is recorded as failed, email_not_configured',
    senderNotice?.sender_notice_status === 'failed' && senderNotice?.sender_notice_error === 'email_not_configured', JSON.stringify(senderNotice));

  await h.crossSite('after', manifest); // the other sites read the database the real endpoint just changed

  // ------------------------------------------- after: the public record
  const lineage = await call(anon, 'GET', `/api/lineage/${publicCode}`);
  const types = (lineage.json?.events || []).map((e) => e.eventType);
  const transferred = (lineage.json?.events || []).find((e) => e.eventType === 'transferred');
  const publicText = lineage.text + (await call(anon, 'GET', `/api/registry/${publicCode}`)).text + (await call(anon, 'GET', '/api/atlas')).text;
  const privateStrings = [S.email, R.email, W.email, S.name, R.name, PRIVATE.journal, PRIVATE.note, 'PASSING-ARTIST-MESSAGE-MARKER', ownershipCode, 'USD 100'];
  const leaked = privateStrings.filter((value) => publicText.includes(value));
  check('P7', 'public lineage gains one transferred event after the existing ones, carrying only opaque references and the kind',
    lineage.status === 200 && types.join(',') === `${typesBefore.join(',')},transferred`
      && transferred && Object.keys(transferred.payload || transferred.publicPayload || {}).sort().join(',') === 'fromRef,toRef,transferKind',
    `before ${typesBefore.join(',')} after ${types.join(',')} payload ${JSON.stringify(transferred?.payload || transferred?.publicPayload || null)}`);
  check('P7', 'nothing private is on lineage, registry or Atlas after the passing (no emails, names, journal, note, artist message, Ownership Code, declared value)',
    leaked.length === 0, leaked.join(', '));
  const registry = await call(anon, 'GET', `/api/registry/${publicCode}`);
  check('P7', 'held stays true for the public record', registry.json?.identity?.held === true, String(registry.json?.identity?.held));
  const atlasAfter = h.findIdentity((await call(anon, 'GET', '/api/atlas')).json?.state, publicCode)[0];
  check('P7', 'S\'s consent no longer places or names the piece on /api/atlas (private, no city, no placedBy)',
    atlasAfter?.status === 'private' && atlasAfter.city === null && !('placedBy' in atlasAfter),
    JSON.stringify({ status: atlasAfter?.status, city: atlasAfter?.city, placedBy: atlasAfter?.placedBy }));
  const staleConsent = rows('SELECT user_id, share_city, city_id FROM collector_piece_privacy WHERE keeper_piece_id = ?', keeperPieceId)[0];
  record('P7', 'S\'s piece-privacy row after the passing', 'finding',
    `row kept, user_id is still S's internal id (${staleConsent?.user_id === appId(S)}), share_city ${staleConsent?.share_city}, city_id ${staleConsent?.city_id}; it is inert because the Atlas join requires the row's user to be the current keeper`);

  // --------------------------------------------- after: the old keeper S
  const sPiece = await call(S, 'GET', `/api/keeper/piece?publicCode=${publicCode}`);
  const sHide = await call(S, 'POST', '/api/keeper/light', { publicCode, hidden: false });
  const sIntentGet = await call(S, 'GET', '/api/keeper/intention?pieceId=ZZ-903&editionNumber=0');
  const sIntentPost = await call(S, 'POST', '/api/keeper/intention', { pieceId: 'ZZ-903', editionNumber: 0, action: 'compose', kind: 'journal', body: 'after' });
  const sNote = await call(S, 'PUT', '/api/keeper/piece', { publicCode, currentDisplayLocation: 'S AFTER NOTE' });
  const sMsg = await call(S, 'GET', `/api/keeper/message?publicCode=${publicCode}`);
  const sPrivacyWrite = await call(S, 'PUT', '/api/collector/privacy', { piece: { keeperPieceId, shareCity: true, cityId: 'denpasar-id' } });
  const sPrivacyRead = await call(S, 'GET', `/api/collector/privacy?piece=${keeperPieceId}`);
  check('P8', 'old keeper S: piece reads byYou false with no light, note or history; cannot show or hide the light (403); cannot write intentions (403); cannot edit the note (403); cannot read the sealed message (404)',
    sPiece.json?.byYou === false && !('light' in sPiece.json) && !('currentDisplayLocation' in sPiece.json) && !('stewardHistory' in sPiece.json)
      && sHide.status === 403 && sIntentPost.status === 403 && sNote.status === 403 && sMsg.status === 404,
    [sPiece.status, sHide.status, sIntentGet.status, sIntentPost.status, sNote.status, sMsg.status].join(','));
  const sIntentRows = sIntentGet.json?.intentions || [];
  check('P8', 'old keeper S can still read their OWN journal line and yearly intention on the piece they used to keep (200, readOnly true, no birthday window to write in), and nothing else',
    sIntentGet.status === 200 && sIntentGet.json?.readOnly === true && sIntentGet.json?.birthdayWindow === null
      && sIntentRows.some((r) => r.body === PRIVATE.journal) && sIntentRows.some((r) => r.body === 'PASSING-S-MOTIVATION-MARKER')
      && !text(sIntentGet.json).includes('PASSING-R-'),
    `${sIntentGet.status} readOnly ${sIntentGet.json?.readOnly} rows ${sIntentRows.length} ${sIntentGet.json?.error || ''}`);
  check('P8', 'old keeper S cannot change this piece\'s privacy (write refused) and reads none of the piece\'s privacy',
    sPrivacyWrite.status >= 400 && !text(sPrivacyRead.json).includes('denpasar-id'),
    `write ${sPrivacyWrite.status} ${sPrivacyWrite.json?.error || ''}; read ${sPrivacyRead.status} ${text(sPrivacyRead.json).slice(0, 160)}`);

  // ------------------------------------------------ after: the new keeper R
  const rPiece = await call(R, 'GET', `/api/keeper/piece?publicCode=${publicCode}`);
  const rIntent = await call(R, 'GET', '/api/keeper/intention?pieceId=ZZ-903&editionNumber=0');
  const rPrivacy = await call(R, 'GET', `/api/collector/privacy?piece=${keeperPieceId}`);
  const rLeft = (rIntent.json?.inherited || []).map((entry) => entry.body);
  const rText = text(rPiece.json) + text(rIntent.json) + text(rPrivacy.json);
  check('P9', 'new keeper R: sees the piece as theirs; S\'s private note is gone (display location null); R\'s own intentions list is empty, and S, who never chose, leaves their journal and yearly intention to R (G76); R\'s privacy reads as default, not S\'s',
    rPiece.json?.byYou === true && rPiece.json?.currentDisplayLocation === null && (rIntent.json?.intentions || []).length === 0
      && rLeft.includes(PRIVATE.journal) && rLeft.includes('PASSING-S-MOTIVATION-MARKER') && !rText.includes(PRIVATE.note) && !rText.includes('denpasar-id') && !rText.includes(S.name),
    `byYou ${rPiece.json?.byYou} loc ${JSON.stringify(rPiece.json?.currentDisplayLocation)} intentions ${(rIntent.json?.intentions || []).length} privacy ${rPrivacy.status} ${text(rPrivacy.json).slice(0, 200)}`);
  const rLight = rPiece.json?.light;
  const lightAfter = rows('SELECT look_name, hidden_at, updated_at FROM piece_lights WHERE public_code = ?', publicCode)[0];
  const regAfterLight = (await call(anon, 'GET', `/api/registry/${publicCode}`)).json;
  check('P9', 'the previous keeper\'s hide on the light is cleared by the passing: hidden_at is NULL, R reads light.hidden false, and the public record shows the light again',
    lightAfter?.hidden_at === null && rLight?.hidden === false && Boolean(regAfterLight?.light?.name),
    `before ${lightBefore?.hidden_at}, after ${lightAfter?.hidden_at}; R reads light.hidden ${rLight?.hidden}; public light ${regAfterLight?.light?.name || 'none'}`);
  const rHide = await call(R, 'POST', '/api/keeper/light', { publicCode, hidden: true });
  const regHidden = (await call(anon, 'GET', `/api/registry/${publicCode}`)).json;
  const rShow = await call(R, 'POST', '/api/keeper/light', { publicCode, hidden: false });
  const regShown = (await call(anon, 'GET', `/api/registry/${publicCode}`)).json;
  check('P9', 'R can hide the light themselves (200, gone from the public record) and show it again (200, back)',
    rHide.status === 200 && !regHidden?.light && rShow.status === 200 && Boolean(regShown?.light?.name),
    `hide ${rHide.status} public after hide ${regHidden?.light?.name || 'none'}; show ${rShow.status} public ${regShown?.light?.name || 'none'}`);
  const rMsg = await call(R, 'GET', `/api/keeper/message?publicCode=${publicCode}`);
  const rMsg2 = await call(R, 'GET', `/api/keeper/message?publicCode=${publicCode}`);
  const reveals = rows(`SELECT r.keeper_user_id, r.revealed_at FROM artist_message_reveals r
    JOIN artist_messages m ON m.id = r.message_id WHERE m.keeper_piece_id = ? ORDER BY r.revealed_at`, keeperPieceId);
  const stamp = rows('SELECT revealed_at, body FROM artist_messages WHERE keeper_piece_id = ? AND superseded_at IS NULL', keeperPieceId)[0];
  check('P9', 'the artist\'s sealed message: R\'s first opening is firstReveal true although S opened it earlier, the second is false; S\'s earlier reveal record and the message\'s own stamp are kept, and the message is neither hidden nor re-sealed',
    rMsg.status === 200 && rMsg.json?.message?.body === 'PASSING-ARTIST-MESSAGE-MARKER' && rMsg.json?.message?.firstReveal === true
      && rMsg2.json?.message?.firstReveal === false && sMsg.status === 404
      && reveals.length === 2 && reveals.some((r) => r.keeper_user_id === ids.S) && reveals.some((r) => r.keeper_user_id === ids.R)
      && Boolean(stamp?.revealed_at) && stamp.revealed_at === reveals.find((r) => r.keeper_user_id === ids.S)?.revealed_at,
    `R first ${rMsg.json?.message?.firstReveal}, second ${rMsg2.json?.message?.firstReveal}; reveal rows ${reveals.length}; stamp ${stamp?.revealed_at}`);
  // The yearly intention is per person: S's locked one for this year does not stop R's.
  const rMotivation = await lockMotivation(R, 'PASSING-R-MOTIVATION-MARKER');
  const lockedNow = rows(`SELECT author_user_id FROM keeper_intentions WHERE piece_id = 'ZZ-903' AND kind = 'motivation' AND confirmed_at IS NOT NULL`);
  check('P9', 'the yearly intention is per person: R writes and locks theirs for the same year (200, 200) although S\'s is locked; both stay locked, each by its own author',
    rMotivation.made.status === 200 && rMotivation.locked?.status === 200 && lockedNow.length === 2
      && lockedNow.some((r) => r.author_user_id === ids.S) && lockedNow.some((r) => r.author_user_id === ids.R),
    `compose ${rMotivation.made.status} ${rMotivation.made.json?.error || ''} confirm ${rMotivation.locked?.status} ${rMotivation.locked?.json?.error || ''} locked rows ${lockedNow.length}`);
  const rIntentAfter = await call(R, 'GET', '/api/keeper/intention?pieceId=ZZ-903&editionNumber=0');
  check('P9', 'R\'s own list holds only their own yearly intention; S\'s words stay apart from it',
    rIntentAfter.status === 200 && !text(rIntentAfter.json?.intentions).includes(PRIVATE.journal) && !text(rIntentAfter.json?.intentions).includes('PASSING-S-MOTIVATION-MARKER')
      && text(rIntentAfter.json?.intentions).includes('PASSING-R-MOTIVATION-MARKER'),
    `${rIntentAfter.status} rows ${(rIntentAfter.json?.intentions || []).length}`);
  // R now places the piece themselves, through the endpoint: only R's own choices show.
  const rPlace = await call(R, 'PUT', '/api/collector/privacy', { piece: { keeperPieceId, shareCity: true, cityId: 'denpasar-id' } });
  const atlasR = h.findIdentity((await call(anon, 'GET', '/api/atlas')).json?.state, publicCode)[0];
  const afterText = text(atlasR) + (await call(anon, 'GET', `/api/registry/${publicCode}`)).text;
  check('P9', 'R places the piece in their own city (their own consent row replaces S\'s); the public view shows the city and neither S\'s name nor R\'s (R has not shared a name)',
    rPlace.status === 200 && atlasR?.city?.id === 'denpasar-id' && !('placedBy' in atlasR) && !afterText.includes(S.name) && !afterText.includes(R.name),
    `${rPlace.status} ${rPlace.json?.error || ''} city ${atlasR?.city?.id} placedBy ${atlasR?.placedBy}`);
  const sJournalRow = rows('SELECT author_user_id FROM keeper_intentions WHERE piece_id = ? AND kind = ?', 'ZZ-903', 'journal');
  check('P9', 'S\'s journal line is preserved after the passing: one row kept, author S, readable by S alone (shown in P8), unreadable by R',
    sJournalRow.length === 1 && sJournalRow[0].author_user_id === ids.S, `${sJournalRow.length} row(s)`);
  record('P9', 'the author permitting the successor to read their journal', 'not built',
    'no locked wording yet; entries are preserved, the successor does not read them, only the author does');
  // ------------------------------------------- the artist's own transfer
  // ZZ-902 (plateless, held by C since check 3) goes to W through the admin
  // steward transfer. Light visible before, to compare with ZZ-903.
  {
    const db = h.localDb(); // no endpoint writes piece_lights
    db.prepare('INSERT INTO piece_lights (public_code, look_name, colors, updated_at, hidden_at) VALUES (?, ?, ?, ?, NULL)')
      .run(plain.publicCode, 'Plateless Dawn', JSON.stringify(['#ffcc00']), Date.now());
    db.close();
  }
  const cHide = await call(keeperC, 'POST', '/api/keeper/light', { publicCode: plain.publicCode, hidden: true });
  const plainHiddenBefore = rows('SELECT hidden_at FROM piece_lights WHERE public_code = ?', plain.publicCode)[0]?.hidden_at;
  check('P10', 'C hides the light of ZZ-902 before the artist transfers it (200, hidden_at set)',
    cHide.status === 200 && Number(plainHiddenBefore) > 0, `${cHide.status} ${cHide.json?.error || ''} hidden_at ${plainHiddenBefore}`);
  const version0 = rows('SELECT steward_version FROM keeper_pieces WHERE id = ?', plain.keeperPieceId)[0]?.steward_version;
  const version = () => rows('SELECT steward_version FROM keeper_pieces WHERE id = ?', plain.keeperPieceId)[0]?.steward_version;
  const adminBody = (extra = {}) => ({
    action: 'transfer_steward', targetEmail: W.email, transferKind: 'gift',
    reason: 'Rehearsal: the artist hands the plateless piece to W.',
    idempotencyKey: `admin-transfer-${rand(6)}`, expectedStewardVersion: version(), ...extra,
  });
  const path = `/api/admin/maintenance/${plain.keeperPieceId}/actions`;
  const locked = new Actor('admin without unlock', admin.email, admin.name);
  locked.cookies = new Map([...admin.cookies].filter(([k]) => k !== 'registry_unlock'));
  const tLocked = await call(locked, 'POST', path, adminBody());
  const tStale = await call(admin, 'POST', path, adminBody({ expectedStewardVersion: 99 }));
  const tUnverified = await call(admin, 'POST', path, adminBody({ targetEmail: U.email }));
  const tSame = await call(admin, 'POST', path, adminBody({ targetEmail: keeperC.email }));
  const tKind = await call(admin, 'POST', path, adminBody({ transferKind: 'barter' }));
  const key = `admin-transfer-${rand(6)}`;
  const tOk = await call(admin, 'POST', path, adminBody({ idempotencyKey: key }));
  const tReplay = await call(admin, 'POST', path, adminBody({ idempotencyKey: key, expectedStewardVersion: version0 }));
  check('P10', 'artist transfer ZZ-902 to W: locked registry 403, stale version 409, unverified target 409, same keeper 409, bad kind 400, correct request 200',
    tLocked.status === 403 && tStale.status === 409 && tUnverified.status === 409 && tSame.status === 409 && tKind.status === 400 && tOk.status === 200,
    [tLocked, tStale, tUnverified, tSame, tKind, tOk].map((r) => `${r.status}${r.json?.error ? ':' + r.json.error : ''}`).join(' '));
  check('P10', 'the same request replayed is accepted as a replay and creates no second transfer',
    tReplay.status === 200 && rows('SELECT COUNT(*) AS n FROM artwork_transfer_intents WHERE keeper_piece_id = ?', plain.keeperPieceId)[0].n === 1,
    `${tReplay.status} ${tReplay.json?.error || ''}`);
  const cOld = await call(keeperC, 'GET', `/api/keeper/piece?publicCode=${plain.publicCode}`);
  const wNew = await call(W, 'GET', `/api/keeper/piece?publicCode=${plain.publicCode}`);
  const plainRegistry = await call(anon, 'GET', `/api/registry/${plain.publicCode}`);
  const plainLight = rows('SELECT hidden_at FROM piece_lights WHERE public_code = ?', plain.publicCode)[0];
  check('P10', 'after the artist transfer: C no longer keeps it, W does, held true, the light C had hidden is shown again (hidden_at cleared by the transfer), and no private text is public',
    cOld.json?.byYou === false && wNew.json?.byYou === true && plainRegistry.json?.identity?.held === true
      && plainLight?.hidden_at === null && plainRegistry.json?.light?.name === 'Plateless Dawn'
      && ![keeperC.email, W.email, keeperC.name].some((v) => plainRegistry.text.includes(v)),
    `C byYou ${cOld.json?.byYou} W byYou ${wNew.json?.byYou} held ${plainRegistry.json?.identity?.held} hidden_at ${plainLight?.hidden_at}`);

  // ----------------------------------- the contested claim, refusal path
  // keeperB claimed ZZ-901 in check 3 (202). The silence pass needs reminder
  // emails to be recorded first, so with mail off it can never complete.
  const pieceAOpen = await call(keeperA, 'GET', `/api/keeper/piece?publicCode=${h.mainPublicCode}`);
  check('P11', 'with mail off the open claim on ZZ-901 stays open with zero reminders, so the thirty-day silence pass cannot run here (fail closed)',
    pieceAOpen.json?.pendingClaim && pieceAOpen.json.pendingClaim.remindersSent === 0 && pieceAOpen.json?.byYou === true, JSON.stringify(pieceAOpen.json?.pendingClaim || null));
  const refuseB = await call(keeperB, 'POST', '/api/keeper/claim-refusal', { publicCode: h.mainPublicCode });
  const refuseA = await call(keeperA, 'POST', '/api/keeper/claim-refusal', { publicCode: h.mainPublicCode });
  const refuseAgain = await call(keeperA, 'POST', '/api/keeper/claim-refusal', { publicCode: h.mainPublicCode });
  check('P11', 'the claimant cannot refuse (403); the keeper refuses the open claim (200); a repeat finds nothing to refuse (404); the keeper still keeps ZZ-901',
    refuseB.status === 403 && refuseA.status === 200 && refuseAgain.status === 404
      && rows('SELECT keeper_user_id FROM keeper_pieces WHERE public_code = ?', h.mainPublicCode)[0]?.keeper_user_id === rows('SELECT id FROM user WHERE email = ?', keeperA.email)[0]?.id,
    [refuseB, refuseA, refuseAgain].map((r) => `${r.status}${r.json?.error ? ':' + r.json.error : ''}`).join(' '));

  // ---------------------------------------------------- not built
  record('P12', 'a keeper releasing a piece (no passing, no recipient)', 'not built',
    'no endpoint sets keeper_pieces.released_at; the only writer of that column in functions/ is the re-bind in _lib/keeperClaim.js, which clears it');
  record('P12', 'the sender cancelling after the receiver accepted, or undoing a completed passing', 'not built',
    'cancel works only while pending (409 passing_not_pending after accept, shown in P6); there is no undo of a completed passing. The receiver declining a pending passing is now built (P13)');
  record('P12', 'a keeper giving a piece up with no receiver', 'not built',
    'on purpose: the settled rule is that a piece is never orphaned, so there is no action that ends a keeper\'s hold without a named receiver or the thirty-day silence pass');
  record('P12', 'a passing completing without the receiver (silence pass) in this rehearsal', 'not run',
    'implemented in _lib/claimSilence.js but it records a reminder only after an email really sent, so it cannot complete with mail off; the refusal branch was run (P11)');
  record('P12', 'email delivery of the invitation and of the sender notice', 'not run', 'mail is off by design; the token was derived with the server\'s own HMAC (the same value the email link carries)');

  return { publicCode, keeperPieceId, passingId: passD?.id, plainPublicCode: plain.publicCode };
}

// ---------------------------------------------------------------- Part B

export async function saleRehearsal(h) {
  const { call, check, record, rand, admin, anon, Actor } = h;
  const rows = (sql, ...args) => h.dbAll(sql, ...args);

  const buyer = new Actor('buyer', 'buyer@rehearsal.invalid', 'Bea Buyer Rehearsal');
  const other = new Actor('another verified person', 'other-person@rehearsal.invalid', 'Otto Other Rehearsal');
  for (const actor of [buyer, other]) await h.signUp(actor);
  h.markVerified([buyer.email, other.email]);

  // The piece for sale (edition 1 of 3) and a similarly named decoy, both
  // issued and qualified so either could be bound.
  const sold = await h.issueQualified('ZZ-905', 'NON-PRODUCTION Sale Rehearsal Piece', { kind: 'numbered', number: 1, size: 3 });
  const decoy = await h.issueQualified('ZZ-906', 'NON-PRODUCTION Sale Rehearsal Piece Two', { kind: 'unique' });
  check('SA1', 'two similarly named synthetic pieces issued and qualified: ZZ-905 edition 1 of 3 and ZZ-906 unique',
    sold.qualified && decoy.qualified && sold.keeperPieceId !== decoy.keeperPieceId, `${sold.publicCode} ${decoy.publicCode}`);
  const soldRecord = (await call(anon, 'GET', `/api/registry/${sold.publicCode}`)).json?.identity;
  check('SA1', 'the registry record of the sold piece is ZZ-905, edition 1, and not the decoy',
    soldRecord?.artworkId === 'ZZ-905' && soldRecord?.edition?.number === 1 || soldRecord?.editionNumber === 1, JSON.stringify(soldRecord).slice(0, 220));

  // Invoice: the studio's own tool. Payment preset first (needed to share an invoice).
  const preset = await call(admin, 'POST', '/api/admin/payment-presets', {
    label: 'Rehearsal bank transfer', method: 'bank', currency: 'USD', instructions: 'Synthetic. No real account.', isDefault: true,
  });
  const invoiceBody = {
    clientName: buyer.name, clientEmail: buyer.email, clientLocation: 'Nowhere (synthetic)',
    jobTitle: 'NON-PRODUCTION Sale Rehearsal Piece, edition 1 of 3',
    jobDescription: 'Synthetic practice sale of ZZ-905 edition 1. No payment is real.',
    currency: 'USD', paymentPresetIds: [preset.json?.preset?.id],
    lineItems: [{ description: 'ZZ-905 NON-PRODUCTION Sale Rehearsal Piece, edition 1 of 3', terms: 'Synthetic', amountCents: 120000 }],
    paymentSchedule: [{ label: 'In full', description: 'Single payment', amountCents: 120000, dueTiming: 'On receipt' }],
  };
  const invoice = await call(admin, 'POST', '/api/admin/invoices', invoiceBody);
  const invoiceId = invoice.json?.invoice?.id;
  check('SA2', 'synthetic invoice created by the studio tool (201, draft)', preset.status === 201 && invoice.status === 201 && Number.isInteger(invoiceId),
    `preset ${preset.status} ${preset.json?.error || ''} invoice ${invoice.status} ${invoice.json?.error || ''}`);
  const sendInvoice = await call(admin, 'POST', `/api/admin/invoices/${invoiceId}/send`, undefined);
  check('SA2', 'sharing the invoice only marks it sent and returns a link path; the function sends no email at all',
    sendInvoice.status === 200 && Boolean(sendInvoice.json?.publicUrlPath) && !/resend|email/i.test(Object.keys(sendInvoice.json || {}).join(',')), `${sendInvoice.status} ${sendInvoice.json?.error || ''}`);
  const reviewEarly = await call(admin, 'GET', `/api/admin/collector-sales/invoices/${invoiceId}`);
  check('SA3', 'an unpaid invoice cannot be turned into a sale (409 invoice_not_paid)', reviewEarly.status === 409 && reviewEarly.json?.error === 'invoice_not_paid', `${reviewEarly.status} ${reviewEarly.json?.error || ''}`);
  const payKey = `rehearsal-pay-${rand(8)}`;
  const pay = await call(admin, 'POST', `/api/admin/invoices/${invoiceId}/mark-paid`, { paidCents: 120000, totalCents: 120000, idempotencyKey: payKey });
  const payAgain = await call(admin, 'POST', `/api/admin/invoices/${invoiceId}/mark-paid`, { paidCents: 120000, totalCents: 120000, idempotencyKey: payKey });
  const payOver = await call(admin, 'POST', `/api/admin/invoices/${invoiceId}/mark-paid`, { paidCents: 100, idempotencyKey: `rehearsal-pay-${rand(8)}` });
  const events = rows('SELECT COUNT(*) AS n, SUM(paid_cents) AS paid FROM invoice_payment_events WHERE invoice_id = ?', invoiceId)[0];
  check('SA3', 'a manual payment is recorded once: the retry with the same key is a replay (no second event), a further payment is refused as overpayment',
    pay.status === 200 && pay.json?.replayed === false && payAgain.status === 200 && payAgain.json?.replayed === true
      && payOver.status === 409 && events.n === 1 && Number(events.paid) === 120000,
    `${pay.status} ${payAgain.status} ${payOver.status}:${payOver.json?.error || ''} events ${events.n} paid ${events.paid}`);

  // The paid invoice becomes a verified sale, tied to ONE identity.
  const review = await call(admin, 'GET', `/api/admin/collector-sales/invoices/${invoiceId}`);
  const revision = review.json?.invoice?.revision;
  const reviewBody = (extra = {}) => ({
    revision, artworkId: 'ZZ-905', edition: { kind: 'numbered', number: 1 },
    saleDate: '2026-12-15', artworkPriceCents: 120000, singleArtwork: true, ...extra,
  });
  const saleUrl = `/api/admin/collector-sales/invoices/${invoiceId}`;
  const wrongEdition = await call(admin, 'POST', saleUrl, reviewBody({ edition: { kind: 'numbered', number: 4 } }));
  const wrongKind = await call(admin, 'POST', saleUrl, reviewBody({ edition: { kind: 'unique' } }));
  const salesAfterRefusals = rows('SELECT COUNT(*) AS n FROM artist_verified_sales')[0].n;
  check('SA4', 'the sale review refuses a wrong edition number beyond the edition size (400) and a wrong edition kind (400); nothing recorded by either',
    wrongEdition.status === 400 && wrongKind.status === 400 && salesAfterRefusals === 0,
    `${wrongEdition.status}:${wrongEdition.json?.error || ''} ${wrongKind.status}:${wrongKind.json?.error || ''} sales ${salesAfterRefusals}`);
  const ok = await call(admin, 'POST', saleUrl, reviewBody());
  const saleResult = ok.json?.result;
  check('SA4', 'the sale review with the true artwork and edition records one verified sale linked to the keeper identity of ZZ-905 edition 1',
    ok.status === 200 && saleResult?.keeperPieceId === sold.keeperPieceId, `${ok.status} ${ok.json?.error || ''} link ${saleResult?.keeperPieceId} want ${sold.keeperPieceId}`);
  const retry = await call(admin, 'POST', saleUrl, reviewBody());
  const different = await call(admin, 'POST', saleUrl, reviewBody({ artworkId: 'ZZ-906', edition: { kind: 'unique' } }));
  const saleCount = rows('SELECT COUNT(*) AS n FROM artist_verified_sales WHERE private_reference = (SELECT invoice_number FROM invoices WHERE id = ?)', invoiceId)[0].n;
  const itemRows = rows(`SELECT item.artwork_record_id, rec.artwork_id, rec.keeper_piece_id FROM artist_verified_sale_items item
    JOIN artist_artwork_records rec ON rec.id = item.artwork_record_id`);
  check('SA5', 'a retried review returns the same sale (200); a review of the same invoice for another piece is refused (409 invoice_sale_conflict); exactly one sale row and one item exist',
    retry.status === 200 && ['saleId', 'artworkRecordId', 'keeperPieceId'].every((k) => retry.json?.result?.[k] === saleResult?.[k])
      && different.status === 409 && saleCount === 1 && itemRows.length === 1,
    `retry ${retry.status} different ${different.status}:${different.json?.error || ''} sales ${saleCount} items ${itemRows.length}`);
  check('SA5', 'the sales record, the artwork record and the registry identity are the same piece: ZZ-905 and the same keeper piece id',
    itemRows[0]?.artwork_id === 'ZZ-905' && itemRows[0]?.keeper_piece_id === sold.keeperPieceId, JSON.stringify(itemRows[0] || null));

  // The invitation: made by the sale itself (SA4), tied to the buyer.
  const auto = saleResult?.invitation;
  const autoRow = rows(`SELECT id, keeper_piece_id, intended_recipient_email, idempotency_key, revoked_at FROM artwork_invitations WHERE keeper_piece_id = ?`, sold.keeperPieceId);
  check('SA6', 'the paid-invoice review made the buyer\'s invitation in the same step: created, addressed to the invoice\'s buyer email, linked to the sale by its key, token returned to the admin only, nothing emailed',
    auto?.created === true && typeof auto?.token === 'string' && autoRow.length === 1
      && autoRow[0].intended_recipient_email === buyer.email && autoRow[0].idempotency_key === `sale-invitation:${saleResult?.saleId}`
      && autoRow[0].keeper_piece_id === sold.keeperPieceId && !JSON.stringify(retry.json).includes(auto.token),
    JSON.stringify({ created: auto?.created, rows: autoRow.length, to: autoRow[0]?.intended_recipient_email, key: autoRow[0]?.idempotency_key }));
  check('SA6', 'a retried review returns the same sale and the same single invitation (created false, invitation_exists, no token again, one invitation row)',
    retry.json?.result?.invitation?.created === false && retry.json?.result?.invitation?.reason === 'invitation_exists'
      && retry.json?.result?.invitation?.invitationId === auto?.invitationId && !('token' in (retry.json?.result?.invitation || {}))
      && rows('SELECT COUNT(*) AS n FROM artwork_invitations WHERE keeper_piece_id = ?', sold.keeperPieceId)[0].n === 1,
    JSON.stringify(retry.json?.result?.invitation));
  const expiresAt = new Date(Date.now() + 14 * 86_400_000).toISOString();
  const handBody = (piece, extra = {}) => ({
    keeperPieceId: piece, intendedRecipientEmail: buyer.email, expiresAt, idempotencyKey: `rehearsal-invite-${rand(8)}`, ...extra,
  });
  const inviteSecond = await call(admin, 'POST', '/api/admin/invitations', handBody(sold.keeperPieceId));
  const inviteReserved = await call(admin, 'POST', '/api/admin/invitations', handBody(decoy.keeperPieceId, { idempotencyKey: `sale-invitation:${saleResult?.saleId}` }));
  const inviteDecoy = await call(admin, 'POST', '/api/admin/invitations', handBody(decoy.keeperPieceId));
  const inviteDecoyTwice = await call(admin, 'POST', '/api/admin/invitations', handBody(decoy.keeperPieceId));
  check('SA6', 'a second open invitation for the same piece is refused (409 open_invitation_exists); a hand-made invitation for a piece with none still works (201, the decoy); a second one for the decoy is refused (409); the sale-made key cannot be typed by hand (400)',
    inviteSecond.status === 409 && inviteSecond.json?.error === 'open_invitation_exists'
      && inviteDecoy.status === 201 && typeof inviteDecoy.json?.token === 'string'
      && inviteDecoyTwice.status === 409 && inviteDecoyTwice.json?.error === 'open_invitation_exists'
      && inviteReserved.status === 400,
    [inviteSecond, inviteDecoy, inviteDecoyTwice, inviteReserved].map((r) => `${r.status}:${r.json?.error || ''}`).join(' '));
  const tokenView = await call(anon, 'POST', '/api/invitations/inspect', { token: auto?.token });
  check('SA6', 'the invitation preview names ZZ-905 edition 1 (not ZZ-906)', tokenView.status === 200 && /ZZ-905|Sale Rehearsal Piece/.test(tokenView.text) && !/Piece Two/.test(tokenView.text), `${tokenView.status} ${tokenView.text.slice(0, 200)}`);
  record('SA6', 'delivery of the invitation to the buyer', 'not built',
    'the admin still hands the invitation link over by hand: the review returns the token to the admin once and nothing is emailed. Automatic sending is held back on purpose (money and account email must not cross between the owner\'s sites; the delivery wording is not settled). A lost token cannot be shown again: revoke the invitation in the admin list, then make a new one by hand.');
  const redeemOther = await call(other, 'POST', '/api/invitations/redeem', { token: auto?.token });
  const redeem = await call(buyer, 'POST', '/api/invitations/redeem', { token: auto?.token });
  const redeemAgain = await call(buyer, 'POST', '/api/invitations/redeem', { token: auto?.token });
  const holders = rows('SELECT COUNT(*) AS n FROM artwork_invitation_redemptions WHERE invitation_id IN (SELECT id FROM artwork_invitations WHERE keeper_piece_id = ?)', sold.keeperPieceId)[0].n;
  check('SA7', 'redemption: a different verified person is refused (403 invitation_recipient_mismatch); the buyer redeems the sale-made invitation (200); redeeming again is refused (409); exactly one redemption exists',
    redeemOther.status === 403 && redeemOther.json?.error === 'invitation_recipient_mismatch' && redeem.status === 200 && redeemAgain.status === 409 && holders === 1,
    `${redeemOther.status}:${redeemOther.json?.error || ''} ${redeem.status}:${redeem.json?.error || ''} ${redeemAgain.status}:${redeemAgain.json?.error || ''} redemptions ${holders}`);
  // The decoy's hand-made invitation is left open on purpose: the decoy must stay unheld for SA8.
  const keptSold = await call(buyer, 'GET', `/api/keeper/piece?publicCode=${sold.publicCode}`);
  const keptDecoy = await call(buyer, 'GET', `/api/keeper/piece?publicCode=${decoy.publicCode}`);
  const decoyRegistry = await call(anon, 'GET', `/api/registry/${decoy.publicCode}`);
  const soldRegistry = await call(anon, 'GET', `/api/registry/${sold.publicCode}`);
  check('SA8', 'the buyer keeps ZZ-905 edition 1 and not the decoy ZZ-906; the public record says held for the first and not held for the second',
    keptSold.json?.byYou === true && keptDecoy.json?.byYou === false && soldRegistry.json?.identity?.held === true && decoyRegistry.json?.identity?.held === false,
    `sold byYou ${keptSold.json?.byYou} decoy byYou ${keptDecoy.json?.byYou} held ${soldRegistry.json?.identity?.held}/${decoyRegistry.json?.identity?.held}`);
  const keeperRow = rows('SELECT keeper_user_id FROM keeper_pieces WHERE id = ?', sold.keeperPieceId)[0];
  check('SA8', 'the keeper on the registry row is the buyer\'s account, the same identity the sale record points to',
    keeperRow?.keeper_user_id === rows('SELECT id FROM user WHERE email = ?', buyer.email)[0]?.id && itemRows[0]?.keeper_piece_id === sold.keeperPieceId);
  const qr = await call(anon, 'GET', `/qr/${sold.publicCode}`);
  check('SA8', 'the plate code resolves to the same artwork and edition on /qr',
    qr.status === 302 && (qr.headers.get('location') || '').includes('/works/ZZ-905') && (qr.headers.get('location') || '').includes(`instance=${sold.publicCode}`), qr.headers.get('location') || '');
  // SA10: the typed artwork against the invoice's own artwork reference.
  // Invoice lines are free text and carry no artwork id; the only machine-readable
  // reference is the accepted quote's artworkId on an invoice made from a saved estimate.
  const quote = await call(admin, 'POST', '/api/pricing/quotes', {
    name: 'NON-PRODUCTION reference check', artworkId: 'ZZ-906', configuration: 'Synthetic', quote: 500, suggestedRetail: 500, actualPrice: 500,
  });
  const accepted = await call(admin, 'POST', `/api/pricing/quotes/${quote.json?.quote?.id}/accept`, {
    clientName: buyer.name, clientEmail: buyer.email, artworkTitle: 'NON-PRODUCTION reference check',
    configuration: 'Synthetic', amountCents: 50000, termMode: 'single', conversation: 'Rehearsal',
  });
  const quoteInvoiceId = accepted.json?.invoiceId;
  let mismatch = null; let quotePaid = null;
  if (quoteInvoiceId) {
    {
      // An invoice accepted from a quote may only be paid once a payment option is attached;
      // attaching one is a studio-screen edit with strict quote-matching, so the snapshot is
      // set directly here (the only direct write in this check).
      const db = h.localDb();
      db.prepare("UPDATE invoices SET payment_snapshot_json = '{\"label\":\"Rehearsal bank transfer\"}' WHERE id = ?").run(quoteInvoiceId);
      db.close();
    }
    await call(admin, 'POST', `/api/admin/invoices/${quoteInvoiceId}/send`, undefined);
    quotePaid = await call(admin, 'POST', `/api/admin/invoices/${quoteInvoiceId}/mark-paid`, { paidCents: 50000, totalCents: 50000, idempotencyKey: `rehearsal-pay-${rand(8)}` });
    const quoteReview = await call(admin, 'GET', `/api/admin/collector-sales/invoices/${quoteInvoiceId}`);
    mismatch = await call(admin, 'POST', `/api/admin/collector-sales/invoices/${quoteInvoiceId}`, {
      revision: quoteReview.json?.invoice?.revision, artworkId: 'ZZ-905', edition: { kind: 'numbered', number: 1 },
      saleDate: '2026-12-15', artworkPriceCents: 50000, singleArtwork: true,
    });
  }
  if (mismatch) {
    check('SA10', 'an invoice made from a quote that names ZZ-906 cannot be reviewed as a sale of ZZ-905 (409 invoice_artwork_mismatch); no second sale is recorded',
      mismatch.status === 409 && mismatch.json?.error === 'invoice_artwork_mismatch'
        && rows('SELECT COUNT(*) AS n FROM artist_verified_sales')[0].n === 1,
      `${quotePaid?.status} ${mismatch.status}:${mismatch.json?.error || ''}`);
  } else {
    record('SA10', 'the typed artwork against a quote-sourced invoice', 'not run', `quote ${quote.status} accept ${accepted.status} ${accepted.json?.error || ''}`);
  }
  check('SA10', 'the invoice made by hand (SA2) names no artwork in a machine-readable way, so its review reports invoiceArtworkReference none',
    ok.json?.result?.invoiceArtworkReference === 'none', String(ok.json?.result?.invoiceArtworkReference));
  record('SA10', 'invoice line items and an artwork reference', 'finding',
    'line items are free text (description, terms, amount) with no artwork field, so the typed artwork id cannot be checked against them and was not invented a reference. Only an invoice accepted from a saved estimate carries one (source_quote_json.artworkId), and the review now compares against it when it is a piece id.');
  record('SA9', 'Stripe checkout and automatic payment events', 'not built', 'Stripe checkout is off on purpose (payment links are placeholders); the only implemented payment is the artist recording a manual payment on an invoice (SA3)');
  record('SA9', 'a public inquiry form feeding a sale record', 'not built', 'POST /api/inquire sends an inquiry and creates no invoice, sale, invitation or registry record; the sale begins with the artist\'s invoice');
  record('SA9', 'a duplicate payment event from a payment provider', 'not run', 'there is no provider webhook; the manual payment retry (same idempotency key) was run and is a replay (SA3)');
  return { sold: sold.publicCode, decoy: decoy.publicCode, invoiceId };
}
