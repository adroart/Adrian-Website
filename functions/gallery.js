/**
 * /gallery: an old address on the live site, a room of its own on version 2.
 *
 * The live site has always sent /gallery to /creations (it used to live in
 * public/_redirects). Version 2 uses /gallery for Spaces, and _redirects
 * cannot tell hosts apart, so the redirect lives here instead: on a version 2
 * host (the one switch in utils/v2/launch.ts, the same rule as
 * LAUNCH_FLAGS.artExperience) the app is served; everywhere else the old 301
 * stands, query kept.
 */
import { V2_LAUNCHED, v2On } from '../utils/v2/launch.ts';

export function isV2Request(request, env, launched = V2_LAUNCHED) {
  return v2On(new URL(request.url).hostname, env?.VITE_ART_EXPERIENCE, launched);
}

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  if (!isV2Request(request, env)) {
    return Response.redirect(new URL(`/creations${url.search}`, url).toString(), 301);
  }
  // The prerendered Spaces page, or the app shell if the asset server answers with a redirect.
  const page = await env.ASSETS.fetch(new Request(new URL(`/gallery${url.search}`, url), { method: 'GET', headers: request.headers }));
  if (page.status < 300 || page.status >= 400) return page;
  return env.ASSETS.fetch(new Request(new URL('/', url), { method: 'GET', headers: request.headers }));
}
