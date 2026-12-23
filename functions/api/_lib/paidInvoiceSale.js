import { createVerifiedSale } from './artistSales.js';
import { resolveArtwork } from './artworkCatalog.js';
import { createSaleInvitation, readInvitationPlateCode } from './artworkInvitations.js';

function fail(code) {
  throw Object.assign(new Error(code), { code });
}

async function digest(value) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value)));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function invoiceRow(env, id) {
  const row = await env.DB.prepare(`
    SELECT id, invoice_number, status, client_name, client_email, currency, total_cents,
           amount_paid_cents, paid_at, job_title, job_description, line_items_json, shipping_text
    FROM invoices WHERE id = ?1
  `).bind(id).first();
  if (!row) fail('invoice_not_found');
  return row;
}

function requirePaid(row) {
  if (row.status !== 'paid' || !Number.isSafeInteger(row.total_cents)
    || row.total_cents <= 0 || row.amount_paid_cents !== row.total_cents
    || !Number.isSafeInteger(row.paid_at) || row.paid_at <= 0) fail('invoice_not_paid');
}

async function linkedSale(env, id) {
  return env.DB.prepare(`
    SELECT source.sale_id AS saleId, source.confirmation_digest AS confirmationDigest, source.invoice_revision AS invoiceRevision,
           record.id AS artworkRecordId, record.keeper_piece_id AS keeperPieceId
    FROM paid_invoice_sales source
    JOIN artist_verified_sale_items item ON item.sale_id = source.sale_id
    JOIN artist_artwork_records record ON record.id = item.artwork_record_id
    WHERE source.invoice_id = ?1
  `).bind(id).first();
}

function safeLink(row) {
  return { saleId: row.saleId, artworkRecordId: row.artworkRecordId, keeperPieceId: row.keeperPieceId };
}

/**
 * The artwork the invoice itself names, if it names one in machine-readable form.
 * Line items are free text (description, terms, amount) and carry no artwork id,
 * so the only reference is the accepted quote's snapshot (`artworkId`), present on
 * invoices made from a saved estimate. Read apart from invoiceRow so the review
 * revision digest keeps covering exactly the columns it always did.
 */
async function invoiceArtworkReference(env, id) {
  let row = null;
  try {
    row = await env.DB.prepare('SELECT source_quote_json FROM invoices WHERE id = ?1').bind(id).first();
  } catch { return { kind: 'none' }; }
  let snapshot = null;
  try { snapshot = row?.source_quote_json ? JSON.parse(row.source_quote_json) : null; } catch { snapshot = null; }
  const recorded = typeof snapshot?.artworkId === 'string' ? snapshot.artworkId.trim() : '';
  if (!recorded) return { kind: 'none' };
  if (!/^[A-Z]{2,3}-\d{3}$/i.test(recorded)) return { kind: 'not_comparable', recorded };
  return { kind: 'named', recorded: recorded.toUpperCase() };
}

/** Attach the invitation outcome without ever letting it fail the sale. */
async function withInvitation(env, link, invoice, administrator, now) {
  let invitation;
  try {
    const keeper = link.keeperPieceId
      ? await env.DB.prepare(
        'SELECT id, keeper_user_id, claimed_at, released_at FROM keeper_pieces WHERE id = ?1',
      ).bind(link.keeperPieceId).first()
      : null;
    if (!keeper) {
      invitation = { created: false, reason: 'no_registered_piece' };
    } else if (keeper.keeper_user_id || keeper.claimed_at || keeper.released_at) {
      invitation = { created: false, reason: 'piece_already_held' };
    } else {
      invitation = await createSaleInvitation(env, {
        saleId: link.saleId,
        keeperPieceId: keeper.id,
        buyerEmail: invoice.client_email,
        createdBy: administrator.userId,
        now,
      });
      // The plate's public code lets the admin screen build the buyer's link.
      // Only with a freshly made token: a replay carries neither.
      if (invitation.created === true && typeof invitation.token === 'string') {
        invitation = { ...invitation, publicCode: await readInvitationPlateCode(env, keeper.id) };
      }
    }
  } catch {
    invitation = { created: false, reason: 'invitation_not_created' };
  }
  return { ...link, invitation };
}

export async function loadPaidInvoiceReview(env, id) {
  const row = await invoiceRow(env, id);
  const linked = await linkedSale(env, id);
  if (!linked) requirePaid(row);
  let items = [];
  try { items = JSON.parse(row.line_items_json); } catch { /* Legacy malformed descriptions are optional. */ }
  const revision = await digest(row);
  return {
    invoice: {
      id: row.id, number: row.invoice_number, title: row.job_title, description: row.job_description,
      buyerName: row.client_name, buyerEmail: row.client_email, currency: row.currency,
      totalCents: row.total_cents, paidDate: new Date(row.paid_at * 1000).toISOString().slice(0, 10),
      shipping: row.shipping_text, revision,
      lineItems: Array.isArray(items) ? items.slice(0, 100).map(item => ({
        description: typeof item?.description === 'string' ? item.description : '',
        terms: typeof item?.terms === 'string' ? item.terms : '',
        hasVariants: Array.isArray(item?.variants) && item.variants.length > 0,
        amountCents: Number.isSafeInteger(item?.amountCents) ? item.amountCents : null,
      })) : [],
    },
    linkedSale: linked ? safeLink(linked) : null,
    invoiceChangedSinceLink: Boolean(linked && linked.invoiceRevision !== revision),
  };
}

export async function reviewPaidInvoice(env, id, body, administrator, now) {
  const { artworkId, edition, saleDate, artworkPriceCents, revision } = body;
  if (typeof artworkId !== 'string' || !/^[A-Z]{2,3}-\d{3}$/.test(artworkId)
    || typeof revision !== 'string' || !/^[a-f0-9]{64}$/.test(revision)
    || body.singleArtwork !== true
    || typeof saleDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(saleDate)
    || (artworkPriceCents !== null && (!Number.isSafeInteger(artworkPriceCents) || artworkPriceCents < 0))) {
    fail('invalid_request');
  }
  const kind = edition?.kind;
  const number = kind === 'unique' ? 0 : edition?.number;
  if (!['unique', 'numbered'].includes(kind) || !Number.isSafeInteger(number)
    || (kind === 'numbered' && (number < 1 || number > 9999))) fail('invalid_request');
  const confirmationDigest = await digest([artworkId, kind, number, saleDate, artworkPriceCents, revision]);
  const replay = async () => {
    const linked = await linkedSale(env, id);
    if (!linked) return null;
    if (linked.confirmationDigest !== confirmationDigest) fail('invoice_sale_conflict');
    return safeLink(linked);
  };
  const previous = await replay();
  if (previous) return withInvitation(env, previous, await invoiceRow(env, id), administrator, now);

  const invoice = await invoiceRow(env, id);
  requirePaid(invoice);
  if (await digest(invoice) !== revision) fail('invoice_changed');
  if (artworkPriceCents !== null && artworkPriceCents > invoice.total_cents) fail('invalid_request');
  const reference = await invoiceArtworkReference(env, id);
  if (reference.kind === 'named' && reference.recorded !== artworkId) fail('invoice_artwork_mismatch');
  const artwork = await resolveArtwork(env, artworkId);
  if (!artwork) fail('artwork_not_found');
  if (artwork.editionKind !== 'unspecified' && artwork.editionKind !== kind) fail('invalid_edition');
  if (kind === 'numbered' && artwork.editionSize !== null && number > artwork.editionSize) fail('invalid_edition');
  const keeper = await env.DB.prepare(`
    SELECT piece.id
    FROM keeper_pieces piece
    WHERE piece.piece_id = ?1 AND piece.edition_number = ?2 AND piece.registration_status = 'registered'
      AND piece.plate_status NOT IN ('void', 'superseded')
  `).bind(artworkId, number).first();
  const { results: candidates } = await env.DB.prepare(`
    SELECT id, artwork_id, edition_json, keeper_piece_id, identification_status, record_version
    FROM artist_artwork_records WHERE artwork_id = ?1
      AND json_extract(edition_json, '$.kind') = ?2
      AND (?3 = 0 OR json_extract(edition_json, '$.number') = ?3)
    LIMIT 2
  `).bind(artworkId, kind, number).all();
  if (candidates.length > 1) fail('artwork_record_ambiguous');
  const record = candidates[0];
  if (record?.keeper_piece_id && record.keeper_piece_id !== keeper?.id) fail('artwork_record_ambiguous');
  const priorSale = await env.DB.prepare(`SELECT id FROM artist_verified_sales WHERE private_reference = ?1 LIMIT 1`)
    .bind(invoice.invoice_number).first();
  if (priorSale) {
    const concurrent = await replay();
    if (concurrent) return withInvitation(env, concurrent, invoice, administrator, now);
    fail('existing_invoice_reference');
  }


  try {
    await createVerifiedSale(env, {
      occurrence: { precision: 'exact', value: saleDate },
      buyerEmail: invoice.client_email || null,
      total: { amountMinor: invoice.total_cents, currency: invoice.currency },
      privateReference: invoice.invoice_number,
      privateNotes: null, reconnectionCaseId: null,
      artworks: [{
        artworkRecordId: record?.id ?? null,
        artworkId: record ? null : artworkId,
        edition: record ? null : kind === 'unique' ? { kind } : { kind, number, size: artwork.editionSize },
        price: artworkPriceCents === null ? null : { amountMinor: artworkPriceCents, currency: invoice.currency },
      }],
      idempotencyKey: `paid-invoice:${id}`, administrator, recordedAt: now,
    }, { invoice, confirmationDigest, revision, keeperPieceId: keeper?.id ?? null, record, artworkId, kind, number });
  } catch (error) {
    const concurrent = await replay();
    if (concurrent) return withInvitation(env, concurrent, invoice, administrator, now);
    if (await digest(await invoiceRow(env, id)) !== revision) fail('invoice_changed');
    throw error;
  }
  const linked = await replay();
  if (!linked) fail('atomic_write_failed');
  return {
    ...(await withInvitation(env, linked, invoice, administrator, now)),
    invoiceArtworkReference: reference.kind,
  };
}
