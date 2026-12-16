/**
 * The shared staff list (table staff_members, migration 054). The ADMIN_EMAILS
 * setting stays the list that can never be locked out; this table adds to it.
 * Role 'admin' opens this admin. Role 'worker' is for the lighting site and
 * grants nothing here. Every read fails closed: a missing table or a database
 * error means the table grants nothing.
 */

export const STAFF_ROLES = ['admin', 'worker'];
const EMAIL_SHAPE = /^[^\s@,;<>()"]+@[^\s@,;<>()"]+\.[^\s@,;<>()"]+$/;

export function staffEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function validStaffEmail(value) {
  const email = staffEmail(value);
  return email.length <= 254 && EMAIL_SHAPE.test(email) ? email : null;
}

/** Emails set in site settings (ADMIN_EMAILS), normalised, never removable. */
export function envAdminEmails(env) {
  return typeof env?.ADMIN_EMAILS === 'string'
    ? env.ADMIN_EMAILS.split(',').map(staffEmail).filter(Boolean)
    : [];
}

export function isEnvAdmin(env, email) {
  const normal = staffEmail(email);
  return Boolean(normal) && envAdminEmails(env).includes(normal);
}

/** True only for a live 'admin' row. Any failure is false. */
export async function hasStaffAdminRow(env, email) {
  const normal = staffEmail(email);
  if (!normal || !env?.DB) return false;
  try {
    const row = await env.DB
      .prepare('SELECT role FROM staff_members WHERE email = ?1 AND removed_at IS NULL')
      .bind(normal)
      .first();
    return row?.role === 'admin';
  } catch {
    return false;
  }
}

/**
 * The single place that decides admin authority. `emailVerified` must be the
 * session user's verified flag; an unverified email is never an admin.
 */
export async function isAdminEmail(env, email, emailVerified) {
  if (emailVerified !== true) return false;
  if (isEnvAdmin(env, email)) return true;
  return hasStaffAdminRow(env, email);
}

export async function listStaff(env) {
  const result = await env.DB
    .prepare('SELECT email, role, added_by, added_at FROM staff_members WHERE removed_at IS NULL ORDER BY email ASC')
    .all();
  const rows = Array.isArray(result) ? result : result?.results || [];
  return rows.map((row) => ({
    email: row.email,
    role: row.role,
    addedBy: row.added_by ?? null,
    addedAt: Number(row.added_at),
  }));
}

export async function addStaff(env, { email, role, addedBy, now = Date.now() }) {
  await env.DB
    .prepare(
      `INSERT INTO staff_members (email, role, added_by, added_at, removed_at)
       VALUES (?1, ?2, ?3, ?4, NULL)
       ON CONFLICT(email) DO UPDATE SET
         role = excluded.role, added_by = excluded.added_by,
         added_at = excluded.added_at, removed_at = NULL`,
    )
    .bind(email, role, addedBy ?? null, now)
    .run();
}

export async function removeStaff(env, { email, now = Date.now() }) {
  const result = await env.DB
    .prepare('UPDATE staff_members SET removed_at = ?2 WHERE email = ?1 AND removed_at IS NULL')
    .bind(email, now)
    .run();
  return Number(result?.meta?.changes ?? 0) > 0;
}
