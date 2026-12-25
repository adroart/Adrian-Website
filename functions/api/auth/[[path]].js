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

const SEND_CODE = '/api/auth/email-otp/send-verification-otp';

/** Only a sign-in code is sent to any address, so only its failure says nothing about who has an account. */
async function asksForSignInCode(request, url) {
  if (request.method !== 'POST' || url.pathname !== SEND_CODE) return false;
  const body = await request.clone().json().catch(() => null);
  return body?.type === 'sign-in';
}

/**
 * Better Auth sends the code after it has answered, and answers "success" even
 * when the email never left. Someone would then wait for numbers that are not
 * coming, so for a sign-in code the answer waits for the email.
 */
async function sendSignInCode(context, waitUntil) {
  let notSent = false;
  const sending = [];
  const auth = createAuth(context.env, (promise) => { sending.push(promise); waitUntil?.(promise); }, () => { notSent = true; });
  const response = await auth.handler(context.request);
  await Promise.allSettled(sending);
  if (!response.ok || !notSent) return response;
  return Response.json(
    { code: 'CODE_NOT_SENT', message: 'The code could not be sent.' },
    { status: 502, headers: { 'Cache-Control': 'no-store' } },
  );
}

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

  if (await asksForSignInCode(context.request, url)) return sendSignInCode(context, waitUntil);

  const auth = createAuth(context.env, waitUntil);
  return auth.handler(context.request);
}
