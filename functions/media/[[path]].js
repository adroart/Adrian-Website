const MEDIA_WORKER_ORIGIN = 'https://adrian-website-media.lightcodes.workers.dev';

/** @param {{ request: any, env?: any }} context */
export const onRequest = async ({ request, env }) => {
  const incoming = new URL(request.url);
  // Brought back on another host (scripts/copies/bring-back.mjs): there is no
  // media Worker to send anyone to, so the pictures come straight from the copy.
  if (env?.RUNS_OUTSIDE_CLOUDFLARE === 'true' && env.MEDIA_BUCKET) {
    const object = await env.MEDIA_BUCKET.get(decodeURIComponent(incoming.pathname.replace(/^\/media\//, '')));
    if (!object) return new Response('Not found', { status: 404 });
    return new Response(object.body, {
      headers: { 'Content-Type': object.httpMetadata?.contentType || 'application/octet-stream', 'Cache-Control': 'public, max-age=86400' },
    });
  }
  const upstream = new URL(incoming.pathname + incoming.search, MEDIA_WORKER_ORIGIN);
  // Let the browser request the media Worker directly. Proxying a cold image
  // resize through this Pages Function can exhaust the calling Worker's
  // resources and return 1102 even though the upstream image is available.
  return Response.redirect(upstream, 302);
};
