import { FULL_ARCHIVE } from '../../data/mockData.ts';
import { buildLineageEvent } from './_lib/lineage.js';
import { projectCollectorField } from './_lib/collectorField.js';
import { readPublicPieceLights } from './_lib/pieceLight.js';
import { readCame, readClaimNumbers, readCommissioned } from './_lib/legacyPieces.js';
import { readGuestFeeding, readUnclaimedWarmth } from './_lib/pieceWall.js';
import { writeLedger } from './_lib/plainLedger.js';
import { warnIfCopiesStopped } from './_lib/safeCopies.js';
import {
  canonicalizeAtlasSourceEvent,
  verifyAtlasSourceChains,
} from '../../utils/atlasSourceImport.ts';

function json(body, status = 200, cache = 'no-store') {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': cache },
  });
}

function rows(result) {
  return Array.isArray(result) ? result : result?.results;
}

/**
 * Checks every piece's history against its own hashes. Returns the pieces that
 * fail, by id, with why. One damaged record keeps only itself off the map; the
 * studio's work queue names it (piecesKeptOffTheMap).
 */
async function verifyLocalLineage(env, pieces) {
  const result = await env.DB.prepare(
    `SELECT id, keeper_piece_id, sequence, event_type, event_at, previous_hash,
            event_hash, public_payload_json
       FROM artwork_lineage_events
      ORDER BY keeper_piece_id ASC, sequence ASC`,
  ).all();
  const all = rows(result);
  if (!Array.isArray(all)) throw new Error('atlas_local_lineage_unavailable');
  const byPiece = new Map();
  for (const event of all) {
    const list = byPiece.get(event.keeper_piece_id) || [];
    list.push(event);
    byPiece.set(event.keeper_piece_id, list);
  }
  const seenOrdinals = new Set();
  const setAside = new Map();
  for (const piece of pieces) {
    try {
      await verifyPieceLineage(piece, byPiece.get(piece.id) || [], seenOrdinals);
    } catch (error) {
      setAside.set(piece.id, error.message);
    }
  }
  return setAside;
}

/** Throws when one piece's own history does not hold together. */
async function verifyPieceLineage(piece, events, seenOrdinals) {
  const count = Number(piece.lineage_event_count);
  if (!Number.isSafeInteger(count) || count < 0 || count !== events.length) {
    throw new Error('atlas_local_lineage_count');
  }
  let previousHash = null;
  for (let index = 0; index < events.length; index += 1) {
    const event = events[index];
    if (Number(event.sequence) !== index + 1 || event.previous_hash !== previousHash) {
      throw new Error('atlas_local_lineage_link');
    }
    let publicPayload;
    try {
      publicPayload = JSON.parse(event.public_payload_json);
    } catch {
      throw new Error('atlas_local_lineage_payload');
    }
    const recomputed = await buildLineageEvent({
      keeperPieceId: piece.id,
      sequence: Number(event.sequence),
      eventType: event.event_type,
      eventAt: event.event_at,
      previousHash: event.previous_hash,
      publicPayload,
    });
    if (recomputed.eventHash !== event.event_hash) {
      throw new Error('atlas_local_lineage_hash');
    }
    previousHash = event.event_hash;
  }
  if ((piece.lineage_head_hash || null) !== previousHash) {
    throw new Error('atlas_local_lineage_anchor');
  }
  const firstBounds = events.filter((event) => event.event_type === 'first_bound');
  const ordinal = Number(piece.claim_ordinal);
  if (firstBounds.length > 1
    || (firstBounds.length === 0
      && (piece.claim_ordinal != null || piece.first_bound_event_id != null))
    || (firstBounds.length === 1
      && (!Number.isSafeInteger(ordinal) || ordinal <= 0
        || piece.first_bound_event_id !== firstBounds[0].id
        || seenOrdinals.has(ordinal)))) {
    throw new Error('atlas_local_lineage_ordinal');
  }
  if (firstBounds.length === 1) seenOrdinals.add(ordinal);
}

async function loadAndVerifySourceChains(env, pieces) {
  const [chainResult, eventResult, cityResult] = await Promise.all([
    env.DB.prepare(`SELECT id, keeper_piece_id, source_event_count, source_head_hash
      FROM atlas_source_chains ORDER BY id ASC`).all(),
    env.DB.prepare(`SELECT id, source_chain_id, source_sequence, source_event_id,
      source_event_type, source_event_at, source_previous_hash, source_event_hash,
      source_event_json FROM atlas_source_chain_events
      ORDER BY source_chain_id ASC, source_sequence ASC`).all(),
    env.DB.prepare(`SELECT id, city, region, country, country_code, lat, lng
      FROM atlas_source_cities ORDER BY id ASC`).all(),
  ]);
  const chains = rows(chainResult);
  const events = rows(eventResult);
  const cities = rows(cityResult);
  if (!Array.isArray(chains) || !Array.isArray(events) || !Array.isArray(cities)) {
    throw new Error('atlas_source_unavailable');
  }
  const pieceIds = new Set(pieces.map((piece) => piece.id));
  const piecesById = new Map(pieces.map((piece) => [piece.id, piece]));
  const eventsByChain = new Map();
  for (const row of events) {
    const list = eventsByChain.get(row.source_chain_id) || [];
    list.push(row);
    eventsByChain.set(row.source_chain_id, list);
  }
  const chainIds = new Set(chains.map((chain) => chain.id));
  if ([...eventsByChain.keys()].some((chainId) => !chainIds.has(chainId))) {
    throw new Error('atlas_source_orphan_event');
  }
  const sourceCities = cities.map((city) => ({
    id: city.id,
    city: city.city,
    ...(city.region ? { region: city.region } : {}),
    country: city.country,
    countryCode: city.country_code,
    lat: Number(city.lat),
    lng: Number(city.lng),
  }));
  const verified = new Map();
  const setAside = new Map();
  for (const chain of chains) {
    // Filed under a piece the map does not show (its plate was retired): nothing to place.
    if (!pieceIds.has(chain.keeper_piece_id)) continue;
    try {
      const sourceEvents = readSourceChain(chain, eventsByChain.get(chain.id) || []);
      await checkSourceChains([chain], new Map([[chain.keeper_piece_id, sourceEvents]]), piecesById, sourceCities);
      verified.set(chain.keeper_piece_id, sourceEvents);
    } catch (error) {
      setAside.set(chain.keeper_piece_id, error.message);
    }
  }
  const sound = chains.filter((chain) => verified.has(chain.keeper_piece_id));
  // Each holds on its own; together they must hold too (no event or piece told twice).
  if (sound.length > 1) await checkSourceChains(sound, verified, piecesById, sourceCities);
  return { sourceEventsByPiece: verified, cities, setAside };
}

/** One imported chain's events, checked against the rows that store them. */
function readSourceChain(chain, chainRows) {
  if (Number(chain.source_event_count) !== chainRows.length || chainRows.length === 0) {
    throw new Error('atlas_source_count');
  }
  return chainRows.map((row, index) => {
    if (Number(row.source_sequence) !== index + 1) throw new Error('atlas_source_sequence');
    let event;
    try {
      event = JSON.parse(row.source_event_json);
    } catch {
      throw new Error('atlas_source_json');
    }
    if (canonicalizeAtlasSourceEvent(event) !== row.source_event_json
      || event.id !== row.source_event_id || event.type !== row.source_event_type
      || event.date !== row.source_event_at || event.prevHash !== row.source_previous_hash
      || event.hash !== row.source_event_hash) {
      throw new Error('atlas_source_envelope');
    }
    return event;
  });
}

/** Throws unless these chains hold together and belong to the pieces they are filed under. */
async function checkSourceChains(chains, eventsByPiece, piecesById, sourceCities) {
  const strict = await verifyAtlasSourceChains(
    chains.flatMap((chain) => eventsByPiece.get(chain.keeper_piece_id)),
    sourceCities,
  );
  const strictByHead = new Map(strict.chains.map((sourceChain) => [sourceChain.headHash, sourceChain]));
  for (const chain of chains) {
    const sourceChain = strictByHead.get(chain.source_head_hash);
    const keeper = piecesById.get(chain.keeper_piece_id);
    if (!sourceChain || !keeper
      || sourceChain.events.length !== Number(chain.source_event_count)
      || sourceChain.pieceId !== keeper.piece_id
      || sourceChain.editionNumber !== Number(keeper.edition_number ?? 0)) {
      throw new Error('atlas_source_keeper_identity');
    }
    const storedEvents = eventsByPiece.get(chain.keeper_piece_id);
    if (storedEvents.some((event, index) => event.hash !== sourceChain.events[index]?.hash)) {
      throw new Error('atlas_source_order');
    }
  }
}

/*
 * What has fed each piece, for its glow (utils/resonantGrid.ts, feedingActs):
 * only the caretaker's own acts, the dream placed and shared and the yearly
 * rituals. Letters are not read: the registry writes them, and years held
 * belong to the ground, not the light (canon/rulings.md, G4).
 * Read only, counted per piece, and never sent anywhere: the feed carries a
 * coarse glow step, not these numbers. Each table is read on its own and
 * allowed to be missing or to fail, because a glow is light, not the map:
 * a piece without its counts simply rests at the base glow.
 */
async function optionalRows(env, sql) {
  try {
    return rows(await env.DB.prepare(sql).all()) || [];
  } catch {
    return [];
  }
}

export async function readFeedingByIdentity(env) {
  // A dream Adrian removed after it shone (G18) is still placed, but it no
  // longer counts as shared. Before migration 041 there are no removals.
  //
  // The light belongs to the piece (canon/rulings.md G43, system audit finding
  // 10): a dream placed by an earlier caretaker keeps feeding it after a
  // passing, the way their rituals and garden answers already did. An archived
  // dream counts as shared when it was shining at the moment it was archived.
  const dreamSql = (removed) => `SELECT keeper_piece_id,
        CASE WHEN archived_at IS NULL
                  AND visibility IN ('anonymous', 'attributed') AND public_revoked_at IS NULL
                  ${removed}
             THEN 1
             WHEN archived_at IS NOT NULL
                  AND public_shared_at IS NOT NULL AND public_revoked_at = archived_at
                  ${removed}
             THEN 1 ELSE 0 END AS shared
      FROM collector_dreams ORDER BY keeper_piece_id ASC`;
  const readDreamRows = async () => {
    try {
      return rows(await env.DB.prepare(dreamSql(`AND NOT EXISTS (
        SELECT 1 FROM collector_shine_removals removal
         WHERE removal.content_id = collector_dreams.id)`)).all()) || [];
    } catch {
      return optionalRows(env, dreamSql(''));
    }
  };
  const [dreamRows, ritualRows, gardenRows, guestCounts] = await Promise.all([
    readDreamRows(),
    optionalRows(env, `SELECT keeper_piece_id, COUNT(*) AS n
      FROM collector_dream_rituals GROUP BY keeper_piece_id ORDER BY keeper_piece_id ASC`),
    // The garden (migration 056): distinct questions answered, never how many
    // answers or how many words (utils/gardenQuestions.ts).
    optionalRows(env, `SELECT keeper_piece_id, COUNT(DISTINCT question_key) AS n
      FROM collector_garden_answers GROUP BY keeper_piece_id ORDER BY keeper_piece_id ASC`),
    // Guests who fed the piece's fire (migration 064): people, capped in feedingActs.
    readGuestFeeding(env),
  ]);
  const feeding = new Map();
  const entry = (id) => {
    if (!feeding.has(id)) feeding.set(id, {});
    return feeding.get(id);
  };
  for (const row of dreamRows) {
    if (!row?.keeper_piece_id) continue;
    const piece = entry(row.keeper_piece_id);
    piece.dreamPlaced = true;
    piece.dreamShared = piece.dreamShared === true || Number(row.shared) === 1;
  }
  for (const row of ritualRows) if (row?.keeper_piece_id) entry(row.keeper_piece_id).rituals = Number(row.n);
  for (const row of gardenRows) {
    if (row?.keeper_piece_id) entry(row.keeper_piece_id).gardenQuestions = Number(row.n);
  }
  for (const [id, n] of guestCounts) if (id && n > 0) entry(id).guests = n;
  return feeding;
}

/** Every minted piece, as the map reads it. */
async function readMintedPieces(env) {
  const pieces = rows(await env.DB.prepare(
    `SELECT piece.id, piece.piece_id, piece.edition_number, piece.public_code,
            piece.registration_status, piece.lineage_head_hash,
            piece.lineage_event_count, ordinal.claim_ordinal,
            ordinal.first_bound_event_id
       FROM keeper_pieces AS piece
       LEFT JOIN collector_claim_ordinals AS ordinal
         ON ordinal.keeper_piece_id = piece.id
      WHERE piece.plate_status IN ('legacy', 'generated', 'active')
      ORDER BY piece.piece_id ASC, piece.edition_number ASC, piece.id ASC`,
  ).all());
  if (!Array.isArray(pieces)) throw new Error('atlas_registry_unavailable');
  return pieces;
}

/** Checks every history once. `setAside` maps a damaged piece's id to why. */
async function verifyPieces(env, pieces) {
  const local = await verifyLocalLineage(env, pieces);
  const source = await loadAndVerifySourceChains(env, pieces);
  const setAside = new Map([...source.setAside, ...local]);
  for (const id of setAside.keys()) source.sourceEventsByPiece.delete(id);
  return { sourceEventsByPiece: source.sourceEventsByPiece, setAside };
}

/** For the studio: the pieces kept off the public map because their history does not check out. */
export async function piecesKeptOffTheMap(env) {
  const pieces = await readMintedPieces(env);
  const { setAside } = await verifyPieces(env, pieces);
  return pieces.filter((piece) => setAside.has(piece.id))
    .map((piece) => ({ id: piece.id, artworkId: piece.piece_id, reason: setAside.get(piece.id) }));
}

export async function buildPublicAtlasState(env, generatedAt = new Date().toISOString()) {
  const [minted, catalogResult, consentResult] = await Promise.all([
    readMintedPieces(env),
    env.DB.prepare(
      `SELECT artwork_id, series, category
         FROM registry_catalog_membership
        ORDER BY artwork_id ASC`,
    ).all(),
    env.DB.prepare(
      `SELECT privacy.keeper_piece_id, privacy.city_id, city.label AS city_label,
              CASE WHEN identity_privacy.share_name = 1 AND keeper.emailVerified = 1
                   THEN substr(trim(keeper.name), 1, 200) END AS placed_by
         FROM collector_piece_privacy AS privacy
         JOIN keeper_pieces AS piece ON piece.id = privacy.keeper_piece_id
         JOIN users AS account ON account.id = privacy.user_id
         LEFT JOIN collector_person_privacy AS identity_privacy ON identity_privacy.user_id = account.id
         LEFT JOIN user AS keeper ON keeper.id = account.auth_user_id
         JOIN profiles AS profile ON profile.user_id = privacy.user_id
         JOIN collector_curated_cities AS city ON city.id = privacy.city_id
        WHERE privacy.share_city = 1
          AND piece.plate_status IN ('legacy', 'generated', 'active')
          AND piece.keeper_user_id = account.auth_user_id
          AND piece.claimed_at IS NOT NULL
          AND piece.released_at IS NULL
          AND city.active = 1
          AND date(profile.birth_date) = profile.birth_date
          AND date(profile.birth_date, '+18 years') <= date(?1)
        ORDER BY privacy.keeper_piece_id ASC`,
    ).bind(generatedAt).all(),
  ]);
  const everyCatalogRow = rows(catalogResult);
  const consentRows = rows(consentResult);
  if (!Array.isArray(everyCatalogRow) || !Array.isArray(consentRows)) {
    throw new Error('atlas_registry_unavailable');
  }
  const { sourceEventsByPiece, setAside } = await verifyPieces(env, minted);
  for (const [id, reason] of setAside) console.error('[atlas] piece kept off the map:', id, reason);
  const pieces = minted.filter((piece) => !setAside.has(piece.id));
  // A work whose piece is set aside is left out altogether: without its record
  // the catalogue would show it as never registered, which may not be true.
  const damagedWorks = new Set(minted.filter((piece) => setAside.has(piece.id)).map((piece) => piece.piece_id));
  const soundWorks = new Set(pieces.map((piece) => piece.piece_id));
  const catalogRows = everyCatalogRow.filter((row) => !damagedWorks.has(row.artwork_id) || soundWorks.has(row.artwork_id));
  /* The registry's own artwork catalogue. An artwork registered through the
     wizard lives only here, never in the published archive, so without this
     its light reaches the map as a bare identifier with no series, and
     anything reading the feed types it as 'other'. Its title is already
     public on the piece's record and registry pages. Read on its own and
     allowed to fail: a title is decoration, the map is the thing. */
  let registryArtworkRows = [];
  try {
    registryArtworkRows = rows(await env.DB.prepare(
      `SELECT id, title, series FROM registry_artworks ORDER BY id ASC`,
    ).all()) || [];
  } catch {
    registryArtworkRows = [];
  }
  /* The published archive first: for a work that appears in both, its
     catalogue entry is the one a visitor already sees everywhere else on
     the site. The registry's own rows fill in every artwork the archive
     has never heard of. */
  const metadataByArtworkId = new Map();
  for (const artwork of registryArtworkRows) {
    if (typeof artwork?.id !== 'string' || !artwork.id) continue;
    metadataByArtworkId.set(artwork.id, {
      id: artwork.id,
      title: artwork.title,
      series: artwork.series,
    });
  }
  for (const artwork of FULL_ARCHIVE) metadataByArtworkId.set(artwork.id, artwork);
  // Match Piece Record and public registry precedence without rewriting any
  // historical document or substituting the companion card's title.
  try {
    const snapshots = rows(await env.DB.prepare(
      `SELECT artwork_id, canonical_json FROM artwork_catalog_snapshots AS snapshot
        WHERE id = (SELECT newest.id FROM artwork_catalog_snapshots AS newest
          WHERE newest.artwork_id = snapshot.artwork_id
          ORDER BY newest.created_at DESC, newest.id DESC LIMIT 1)`,
    ).all()) || [];
    for (const row of snapshots) {
      const metadata = JSON.parse(row.canonical_json);
      if (metadata?.id !== row.artwork_id || typeof metadata.title !== 'string' || !metadata.title.trim()) {
        throw new Error('atlas_snapshot_invalid');
      }
      metadataByArtworkId.set(row.artwork_id, {
        ...metadataByArtworkId.get(row.artwork_id),
        id: row.artwork_id, title: metadata.title, series: metadata.series ?? null, year: metadata.year ?? null,
      });
    }
  } catch (error) {
    if (!/no such table/i.test(String(error?.message))) throw error;
  }
  // Optional per-piece light; empty (and invisible) until the table has rows.
  const lightsByCode = await readPublicPieceLights(env);
  const [feedingByIdentity, numbersByIdentity, commissioned, cameByIdentity, peopleByWork] = await Promise.all([
    readFeedingByIdentity(env),
    // Numbers either side of zero, pieces made for one person, what keepers of
    // older pieces chose to show, and words left with works nobody holds yet (G81 to G85).
    readClaimNumbers(env),
    readCommissioned(env),
    readCame(env),
    readUnclaimedWarmth(env),
  ]);
  return projectCollectorField({
    generatedAt,
    lightsByCode,
    feedingByIdentity,
    numbersByIdentity,
    commissioned,
    cameByIdentity,
    peopleByWork,
    catalogRows,
    identityRows: pieces,
    consentRows,
    metadataByArtworkId,
    sourceEventsByPiece,
  });
}

/** @param {{ request: any, env: any, waitUntil?: (work: Promise<unknown>) => void }} context */
export async function onRequest({ request, env, waitUntil }) {
  if (request.method !== 'GET') {
    return json({ ok: false, error: 'method_not_allowed' }, 405);
  }
  // This page is asked for every day, so it also notices when the safe
  // copies have stopped (at most one look an hour, after the visitor is served).
  if (typeof waitUntil === 'function') {
    waitUntil(warnIfCopiesStopped(env));
    // And it writes any line of the ledger that GitHub could not take before.
    waitUntil(writeLedger(env, { visit: true }));
  }
  if (!env?.DB) return json({ ok: false, error: 'atlas_unavailable' }, 503);
  try {
    const state = await buildPublicAtlasState(env);
    return json({ ok: true, state });
  } catch (error) {
    if (error instanceof Error && /(?:integrity|lineage|source_|anchor|count)/.test(error.message)) {
      return json({ ok: false, error: 'atlas_integrity_error' }, 409);
    }
    return json({ ok: false, error: 'atlas_unavailable' }, 503);
  }
}
