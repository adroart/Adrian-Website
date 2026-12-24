/**
 * Version 2's films, in pieces when asked. Cloudflare Pages answers a request
 * for part of a file with all of it, and Safari on Mac and iPhone will not
 * play a film served that way. Everything else about the file is as Pages
 * serves it. The films are small (7 MB at most), so one is read whole and cut.
 */
import { parseRange } from '../../_shared/byteRange.mjs';

export async function onRequest({ request, env }) {
  const reads = request.method === 'GET' || request.method === 'HEAD';
  if (!reads || !/\.mp4$/i.test(new URL(request.url).pathname)) return env.ASSETS.fetch(request);

  const asked = request.headers.get('Range');
  const plain = new Headers(request.headers);
  for (const name of ['Range', 'If-Range']) plain.delete(name);
  // "Not modified" is an answer about the whole file, never about a part.
  if (asked) for (const name of ['If-None-Match', 'If-Modified-Since']) plain.delete(name);
  const whole = await env.ASSETS.fetch(new Request(request.url, { method: asked ? 'GET' : request.method, headers: plain }));

  const headers = new Headers(whole.headers);
  // A missing film comes back as the app's page.
  if (whole.status !== 200 || !/^video\//i.test(headers.get('Content-Type') ?? '')) return whole;
  headers.set('Accept-Ranges', 'bytes');

  const condition = request.headers.get('If-Range');
  if (!asked || (condition && condition !== headers.get('ETag'))) {
    return new Response(request.method === 'HEAD' ? null : whole.body, { status: 200, headers });
  }

  const bytes = await whole.arrayBuffer();
  const range = parseRange(asked, bytes.byteLength);
  if (range === null) return new Response(request.method === 'HEAD' ? null : bytes, { status: 200, headers });
  if (range === 'unsatisfiable') {
    headers.set('Content-Range', `bytes */${bytes.byteLength}`);
    headers.delete('Content-Length');
    return new Response(null, { status: 416, headers });
  }
  const part = bytes.slice(range.start, range.end + 1);
  headers.set('Content-Range', `bytes ${range.start}-${range.end}/${bytes.byteLength}`);
  headers.set('Content-Length', String(part.byteLength));
  return new Response(request.method === 'HEAD' ? null : part, { status: 206, headers });
}
