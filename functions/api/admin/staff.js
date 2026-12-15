/**
 * /api/admin/staff
 *   GET     staff: the fixed entries from site settings (ADMIN_EMAILS) and the
 *           live rows of staff_members.
 *   POST    {email, role}: add, or add again (clears a removal, updates role).
 *   DELETE  {email}: remove (the row is kept, removed_at is set).
 *
 * Admin only. People on ADMIN_EMAILS are shown but cannot be changed here. You
 * cannot remove yourself, or turn yourself into "Lights only", when that would
 * leave you without admin access.
 */

import { jsonResponse, requireAdminIdentity, requireDb } from '../_lib/admin.js';
import { rateLimit } from '../_lib/ratelimit.js';
import {
  STAFF_ROLES,
  addStaff,
  envAdminEmails,
  isEnvAdmin,
  listStaff,
  removeStaff,
  staffEmail,
  validStaffEmail,
} from '../_lib/staff.js';

async function readBody(request) {
  try {
    const value = await request.json();
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

export async function onRequest({ request, env }) {
  if (!['GET', 'POST', 'DELETE'].includes(request.method)) {
    return jsonResponse({ ok: false, error: 'method_not_allowed' }, 405, { Allow: 'GET, POST, DELETE' });
  }
  const admin = await requireAdminIdentity(request, env);
  if (admin instanceof Response) return admin;
  const missingDb = requireDb(env);
  if (missingDb) return missingDb;

  if (request.method !== 'GET') {
    const limit = rateLimit(`admin-staff:${admin.userId}`, { max: 30, windowMs: 60_000 });
    if (!limit.allowed) {
      return jsonResponse({ ok: false, error: 'rate_limited' }, 429, { 'Retry-After': String(limit.retryAfter) });
    }
  }

  try {
    if (request.method === 'GET') {
      return jsonResponse({
        ok: true,
        fixed: envAdminEmails(env),
        staff: await listStaff(env),
      });
    }

    const body = await readBody(request);
    if (!body) return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
    const email = validStaffEmail(body.email);
    if (!email) return jsonResponse({ ok: false, error: 'invalid_email' }, 400);
    const self = staffEmail(admin.email) === email;
    const fixedAdmin = isEnvAdmin(env, email);

    if (request.method === 'POST') {
      if (!STAFF_ROLES.includes(body.role)) return jsonResponse({ ok: false, error: 'invalid_role' }, 400);
      if (self && body.role !== 'admin' && !fixedAdmin) {
        return jsonResponse({ ok: false, error: 'would_lock_yourself_out' }, 409);
      }
      await addStaff(env, { email, role: body.role, addedBy: staffEmail(admin.email) });
      return jsonResponse({ ok: true, staff: await listStaff(env) });
    }

    if (self && !fixedAdmin) {
      return jsonResponse({ ok: false, error: 'would_lock_yourself_out' }, 409);
    }
    const removed = await removeStaff(env, { email });
    if (!removed) return jsonResponse({ ok: false, error: 'not_found' }, 404);
    return jsonResponse({ ok: true, staff: await listStaff(env) });
  } catch {
    return jsonResponse({ ok: false, error: 'staff_unavailable' }, 500);
  }
}
