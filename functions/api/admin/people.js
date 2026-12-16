/**
 * GET /api/admin/people
 *
 * Read-only picture of who keeps what, in one place, for the artist:
 *   people: every registered person who actively keeps a plate or has an
 *           intention or dream on record, with the plates they keep and
 *           counts of what they have written.
 *   pieces: every plate with its artwork, its keeper (or null, meaning it
 *           rests at the studio), and whether a light is recorded for it
 *           and whether its keeper has hidden that light.
 *
 * Admin only (requireAdmin: verified session, email on ADMIN_EMAILS). No
 * writes. Lists are capped; `truncated` says when a cap was reached. Tables
 * that may not exist yet (intentions, dreams, lights) read as empty, never as
 * an error.
 */

import { jsonResponse, requireAdmin, requireDb } from '../_lib/admin.js';
import { findStaticArtwork } from '../_lib/artworkCatalog.js';
import { projectPieceLight } from '../_lib/pieceLight.js';
import { isMissingTableError } from '../_lib/keeper.js';

export const PEOPLE_LIMIT = 300;
export const PIECES_LIMIT = 600;

function rowsOf(result) {
  return Array.isArray(result) ? result : result?.results || [];
}

async function optionalRows(env, sql) {
  try {
    return rowsOf(await env.DB.prepare(sql).all());
  } catch (error) {
    if (isMissingTableError(error) || /no such (table|column)/i.test(String(error?.message))) return [];
    throw error;
  }
}

function personLabel(row) {
  const name = typeof row?.name === 'string' ? row.name.trim() : '';
  const email = typeof row?.email === 'string' ? row.email.trim() : '';
  return { name: name || null, email: email || null };
}

function titleFor(row) {
  const registryTitle = typeof row.registry_title === 'string' ? row.registry_title.trim() : '';
  return registryTitle || findStaticArtwork(row.piece_id)?.title || row.piece_id;
}

export async function onRequest({ request, env }) {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;
  const missingDb = requireDb(env);
  if (missingDb) return missingDb;
  if (request.method !== 'GET') {
    return jsonResponse({ ok: false, error: 'method_not_allowed' }, 405);
  }

  try {
    const pieceRows = rowsOf(await env.DB.prepare(
      `SELECT kp.id, kp.piece_id, kp.edition_number, kp.public_code,
              kp.keeper_user_id, kp.released_at, kp.plate_status,
              ra.title AS registry_title,
              holder.name AS holder_name, holder.email AS holder_email
         FROM keeper_pieces kp
         LEFT JOIN registry_artworks ra ON ra.id = kp.piece_id
         LEFT JOIN user holder ON holder.id = kp.keeper_user_id
        WHERE kp.public_code IS NOT NULL
        ORDER BY kp.piece_id ASC, kp.edition_number ASC, kp.id ASC
        LIMIT ${PIECES_LIMIT + 1}`,
    ).all());
    const piecesTruncated = pieceRows.length > PIECES_LIMIT;
    const shownPieces = pieceRows.slice(0, PIECES_LIMIT);

    const lightRows = await optionalRows(
      env,
      'SELECT public_code, look_name, colors, updated_at, hidden_at FROM piece_lights',
    );
    const lightByCode = new Map();
    for (const row of lightRows) {
      const light = projectPieceLight(row);
      if (light && typeof row.public_code === 'string') {
        lightByCode.set(row.public_code, { name: light.name, hidden: row.hidden_at != null });
      }
    }

    const pieces = shownPieces.map((row) => {
      const keeping = Boolean(row.keeper_user_id) && !row.released_at;
      return {
        publicCode: row.public_code,
        artworkId: row.piece_id,
        editionNumber: row.edition_number ?? 0,
        title: titleFor(row),
        plateStatus: row.plate_status || null,
        keeper: keeping
          ? { id: row.keeper_user_id, ...personLabel({ name: row.holder_name, email: row.holder_email }) }
          : null,
        light: lightByCode.get(row.public_code) || null,
      };
    });

    const intentionCounts = new Map(
      (await optionalRows(
        env,
        `SELECT author_user_id AS id, COUNT(*) AS n FROM keeper_intentions
          WHERE author_user_id IS NOT NULL AND erased_at IS NULL
          GROUP BY author_user_id`,
      )).map((row) => [row.id, Number(row.n)]),
    );
    const dreamCounts = new Map(
      (await optionalRows(
        env,
        `SELECT author_user_id AS id, COUNT(*) AS n FROM collector_dreams
          GROUP BY author_user_id`,
      )).map((row) => [row.id, Number(row.n)]),
    );

    const people = new Map();
    const person = (id, label) => {
      if (!people.has(id)) {
        people.set(id, { id, ...personLabel(label), pieces: [], intentions: 0, dreams: 0 });
      }
      return people.get(id);
    };
    for (const row of pieceRows) {
      if (!row.keeper_user_id || row.released_at) continue;
      person(row.keeper_user_id, { name: row.holder_name, email: row.holder_email }).pieces.push({
        publicCode: row.public_code,
        artworkId: row.piece_id,
        title: titleFor(row),
      });
    }
    const writers = [...new Set([...intentionCounts.keys(), ...dreamCounts.keys()])];
    for (const id of writers) person(id, null);
    for (const [id, entry] of people) {
      entry.intentions = intentionCounts.get(id) || 0;
      entry.dreams = dreamCounts.get(id) || 0;
      if (!entry.name && !entry.email) {
        const found = await env.DB
          .prepare('SELECT name, email FROM user WHERE id = ?1')
          .bind(id)
          .first()
          .catch(() => null);
        Object.assign(entry, personLabel(found));
      }
    }
    const all = [...people.values()].sort((a, b) => (
      (a.name || a.email || a.id).toLowerCase().localeCompare((b.name || b.email || b.id).toLowerCase())
    ));
    const peopleTruncated = all.length > PEOPLE_LIMIT;

    return jsonResponse({
      ok: true,
      people: all.slice(0, PEOPLE_LIMIT),
      pieces,
      truncated: { people: peopleTruncated, pieces: piecesTruncated },
      limits: { people: PEOPLE_LIMIT, pieces: PIECES_LIMIT },
    });
  } catch {
    return jsonResponse({ ok: false, error: 'people_unavailable' }, 503);
  }
}
