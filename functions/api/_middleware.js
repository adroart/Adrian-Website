/**
 * After anything that changed something (a piece registered, claimed, passed
 * on, a code engraved), the ledger file gets its line. Here, once, so that no
 * page has to remember it. The answer has already gone to the person.
 */
import { ledgerConfigured, writeLedger } from './_lib/plainLedger.js';

export async function onRequest({ request, env, next, waitUntil }) {
  const response = await next();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && response.status < 400 && ledgerConfigured(env)) waitUntil(writeLedger(env));
  return response;
}
