/**
 * The link at the foot of a keeper's fire letter (canon/rulings.md, G69).
 *
 * GET  /api/fire-letters?stop=<token>   the page the link opens. It stops the letters by itself.
 * POST /api/fire-letters?stop=<token>   stops them. Also what a mail app's own Unsubscribe button calls.
 * POST with again=1                     starts them again.
 *
 * Opening the link changes nothing until the page sends its form, because mail
 * scanners open every link in a letter. No sign in: the token can only stop or
 * start these letters, for one keeper and one piece.
 */
import { setFireLetters } from './_lib/fireLetters.js';
import { escapeHtml, REGISTRY_CONTACT } from './_lib/registryMail.js';

// PROPOSED wording, Adrian's to change.
const WORDS = {
  stopping: 'Stopping these emails',
  stop: 'Stop these emails',
  stopped: 'You will not get these emails any more.',
  stoppedUnder: 'People can still feed its fire, and everything they leave is kept there.',
  again: 'Start them again',
  started: 'You will hear when someone feeds its fire.',
  visit: 'Visit its fire',
  unknown: `This link does not work. Write to ${REGISTRY_CONTACT} and Adrian will stop them for you.`,
};

function page(body, status = 200) {
  return new Response(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>Its fire</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#171310;color:#f1e8da;font:19px/1.6 Georgia,serif}
main{max-width:26rem;padding:2rem;text-align:center}
button{font:inherit;color:inherit;background:none;border:1px solid currentColor;border-radius:999px;padding:.7rem 1.5rem;min-height:44px;cursor:pointer}
a{color:inherit;display:inline-block;padding:.7rem}
</style></head><body><main>${body}</main></body></html>`, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export async function onRequest({ request, env }) {
  if (request.method !== 'GET' && request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, POST' } });
  }
  const token = new URL(request.url).searchParams.get('stop') ?? '';
  const action = `/api/fire-letters?stop=${encodeURIComponent(token)}`;
  if (request.method === 'GET') {
    return page(`<form id="stop" method="post" action="${escapeHtml(action)}">
<p>${WORDS.stopping}</p><button>${WORDS.stop}</button></form>
<script>document.getElementById('stop').submit()</script>`);
  }
  let again = false;
  try {
    again = (await request.formData()).get('again') === '1';
  } catch { /* an Unsubscribe button may send no form */ }
  let publicCode = null;
  try {
    publicCode = await setFireLetters(env, { token, stop: !again });
  } catch (error) {
    console.error('[fire-letters] failed:', error?.message);
    return page(`<p>${escapeHtml(WORDS.unknown)}</p>`, 503);
  }
  if (!publicCode) return page(`<p>${escapeHtml(WORDS.unknown)}</p>`, 404);
  const visit = `<a href="/wall/${encodeURIComponent(publicCode)}">${WORDS.visit}</a>`;
  if (again) return page(`<p>${WORDS.started}</p>${visit}`);
  return page(`<p>${WORDS.stopped}</p><p>${WORDS.stoppedUnder}</p>
<form method="post" action="${escapeHtml(action)}"><input type="hidden" name="again" value="1"><button>${WORDS.again}</button></form>${visit}`);
}
