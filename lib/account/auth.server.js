/**
 * Better Auth server instance for the art site's customer accounts.
 *
 * Self-owned login living in the site's own D1 database (binding `DB`). Email
 * one-time-code, email/password, and optional Google OAuth all live in this
 * same Better Auth instance. Replaces Clerk, see
 * todo/plans/better-auth-migration.md and the identity direction in i64os.
 *
 * Built per-request inside Pages Functions because `env` (the D1 binding +
 * secrets) is not a module global there. Better Auth 1.5+ auto-detects a D1
 * binding by duck-typing, so we pass `env.DB` straight in.
 *
 * Also carries the `oneTimeToken` plugin for the cross-site login handoff
 * with mandalacodes.com (identity direction, i64os/substrate/directions/
 * identity.md): both sites bind the SAME D1 database, so a token minted
 * here against this session is verifiable there against the same
 * `verification` row — no new table, no network call between the sites. See
 * functions/api/auth/handoff.js and functions/api/auth/handoff/accept.js.
 *
 * Required env (Infisical dev / Cloudflare Pages prod):
 *   BETTER_AUTH_SECRET     random 32+ char string
 *   BETTER_AUTH_URL        deployed origin, e.g. https://adrianrasmussen.com
 *   RESEND_API_KEY         existing key, reused for authentication email
 *   RESEND_FROM_EMAIL      existing verified sender (default below)
 *   GOOGLE_CLIENT_ID       optional Google OAuth client ID
 *   GOOGLE_CLIENT_SECRET   optional Google OAuth client secret
 */

import { betterAuth } from 'better-auth';
import { emailOTP, oneTimeToken } from 'better-auth/plugins';

const DEFAULT_FROM = 'noreply@adrianrasmussen.com';

/**
 * @param {Record<string, any>} env  Pages Functions env (D1 binding + secrets)
 * @param {(p: Promise<any>) => void} [waitUntil]  context.waitUntil, bound
 * @param {() => void} [onCodeNotSent]  told when a code's email was refused or never left
 */
export function createAuth(env, waitUntil, onCodeNotSent) {
  const baseURL = env.BETTER_AUTH_URL || 'http://localhost:5555';
  const fromEmail = env.RESEND_FROM_EMAIL || DEFAULT_FROM;

  return betterAuth({
    database: env.DB,
    secret: env.BETTER_AUTH_SECRET,
    baseURL,
    basePath: '/api/auth',
    // Localhost origins are trusted only in dev; never widen CSRF origin
    // checks to localhost on a production deployment.
    trustedOrigins: [
      baseURL,
      'https://adrianrasmussen.com',
      'https://www.adrianrasmussen.com',
      ...(!env.BETTER_AUTH_URL || env.BETTER_AUTH_URL.includes('localhost')
        ? ['http://localhost:5555', 'http://127.0.0.1:5555', 'http://localhost:8788']
        : []),
    ],
    advanced: {
      backgroundTasks: {
        handler: (promise) => waitUntil?.(promise),
      },
    },
    // Create-account / log-in with a password. Email verification is not
    // required to sign up (kept simple for v1); can be tightened later.
    // Password recovery revokes existing sessions.
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      minPasswordLength: 8,
      revokeSessionsOnPasswordReset: true,
    },
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ['google'],
        requireLocalEmailVerified: true,
      },
    },
    // "Continue with Google" is active only when the key pair is set in env.
    // Better Auth derives the callback from baseURL:
    //   https://adrianrasmussen.com/api/auth/callback/google
    ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          socialProviders: {
            google: {
              clientId: env.GOOGLE_CLIENT_ID,
              clientSecret: env.GOOGLE_CLIENT_SECRET,
            },
          },
        }
      : {}),
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 10 * 60,
        storeOTP: 'hashed',
        async sendVerificationOTP({ email, otp, type }) {
          try {
            if (!env.RESEND_API_KEY) {
              throw new Error('Authentication email delivery is not configured');
            }
            const isPasswordReset = type === 'forget-password';
            const subject = isPasswordReset ? 'Reset your password' : 'Your sign-in code';
            const purpose = isPasswordReset ? 'password reset' : 'sign-in';
            const res = await fetch('https://api.resend.com/emails', {
              method: 'POST',
              signal: AbortSignal.timeout(10_000),
              headers: {
                Authorization: `Bearer ${env.RESEND_API_KEY}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                from: `Adrian Rasmussen Art <${fromEmail}>`,
                to: [email],
                subject,
                text: `Your ${purpose} code is ${otp}. It expires in 10 minutes.`,
              }),
            });
            if (!res.ok) {
              const err = await res.text().catch(() => '');
              throw new Error(`Resend failed (${res.status}): ${err}`);
            }
          } catch (error) {
            // Better Auth logs this and answers "success" all the same.
            onCodeNotSent?.();
            throw error;
          }
        },
      }),
      // Cross-site login handoff (mandalacodes.com <-> adrianrasmussen.com).
      // Single use (verifying consumes the `verification` row), short-lived,
      // hashed at rest, and mintable only from server code (never a raw
      // client HTTP request to /api/auth/one-time-token/generate) — see
      // functions/api/auth/handoff.js for the only caller.
      oneTimeToken({
        expiresIn: 2,
        storeToken: 'hashed',
        disableClientRequest: true,
      }),
      {
        id: 'google-sign-in-scope-isolation',
        init(context) {
          return {
            context: {
              socialProviders: context.socialProviders.map(provider => provider.id !== 'google' ? provider : {
                ...provider,
                async createAuthorizationURL(input) {
                  const url = await provider.createAuthorizationURL(input);
                  // Better Auth 1.6.22 hard-codes incremental authorization.
                  // Login must not inherit unrelated grants to this Google
                  // project (such as incompatible YouTube/Drive permissions).
                  url.searchParams.set('include_granted_scopes', 'false');
                  return url;
                },
              }),
            },
          };
        },
      },
    ],
  });
}
