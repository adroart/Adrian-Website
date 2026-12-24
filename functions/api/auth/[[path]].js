/**
 * Catch-all handler for Better Auth. Every /api/auth/* request (send code,
 * verify code, email/password, session, sign-out, and OAuth callbacks) is
 * handled here.
 *
 * The auth instance is built per-request because Pages Functions have no
 * module-global env. `context.request` is a standard Request and
 * `auth.handler` returns a standard Response.
 */

import { createAuth } from '../../../lib/account/auth.server.js';
import { refuseTooManySignIns } from '../_lib/signInLimits.js';

export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.pathname === '/api/auth/config') {
    if (context.request.method !== 'GET') {
      return new Response('Method not allowed', {
        status: 405,
        headers: { 'Cache-Control': 'no-store' },
      });
    }
    return Response.json(
      { google: Boolean(context.env.GOOGLE_CLIENT_ID && context.env.GOOGLE_CLIENT_SECRET) },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const waitUntil = context.waitUntil?.bind(context);
  const refused = await refuseTooManySignIns(context.request, context.env, waitUntil);
  if (refused) return refused;

  const auth = createAuth(context.env, waitUntil);
  return auth.handler(context.request);
}
