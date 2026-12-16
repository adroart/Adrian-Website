/**
 * GET /api/admin/inquiries
 *
 * Read-only list of stored inquiries, newest first. Admin only. Returns an empty
 * list, not an error, while migrations/056_inquiries.sql has not been applied.
 */

import { jsonResponse, requireAdmin, requireDb } from '../_lib/admin.js';

export async function onRequestGet({ request, env }) {
  const denied = await requireAdmin(request, env);
  if (denied) return denied;
  const missingDb = requireDb(env);
  if (missingDb) return missingDb;
  try {
    const { results } = await env.DB.prepare(
      `SELECT id, created_at AS createdAt, kind, name, email, piece_title AS pieceTitle,
              email_status AS emailStatus
         FROM inquiries ORDER BY created_at DESC LIMIT 200`
    ).all();
    return jsonResponse({ ok: true, inquiries: results ?? [] });
  } catch (error) {
    console.error('Inquiries not read:', error instanceof Error ? error.message : String(error));
    return jsonResponse({ ok: true, inquiries: [], notStored: true });
  }
}
