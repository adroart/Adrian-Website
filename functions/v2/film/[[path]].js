/**
 * Version 2's films, in pieces when asked. Cloudflare Pages answers a request
 * for part of a file with all of it, and Safari on Mac and iPhone will not
 * play a film served that way. Everything else about the file is as Pages
 * serves it. The films are small (7 MB at most), so one is read whole and cut.
 *
 * A film kept with the site's pictures (FROM_MEDIA) is asked for there and cut
 * as it streams, so it plays on an iPhone from this address too.
 */
import { parseRange } from '../../_shared/byteRange.mjs';

const MEDIA_WORKER_ORIGIN = 'https://adrian-website-media.lightcodes.workers.dev';
/** Only these: this address never passes on anything else. */
const FROM_MEDIA = {
  '/v2/film/about/star-dance.mp4': '/media/video/1659598159715_vc8cqr-browser.mp4',
  '/v2/film/light/programmed-light.mp4': '/media/video/technicianofthesacred_-_Bc27Krhn7j__kwimjc.mp4',
};

/** `length` bytes of a stream from `start`, without ever holding the film in memory. */
function cut(body, start, length) {
  let skip = start;
  let left = length;
  return body.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      const from = Math.min(skip, chunk.byteLength);
      skip -= from;
      const part = chunk.subarray(from, from + left);
      left -= part.byteLength;
      if (part.byteLength) controller.enqueue(part);
      if (left === 0) controller.terminate();
    },
  }));
}

async function fromMedia(request, path) {
  const asked = request.headers.has('If-Range') ? null : request.headers.get('Range');
  const answer = await fetch(`${MEDIA_WORKER_ORIGIN}${path}`, { headers: asked ? { Range: asked } : {} });
  const headers = new Headers({ 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=31536000, immutable' });
  for (const name of ['Content-Type', 'Content-Length', 'Content-Range', 'ETag']) {
    const value = answer.headers.get(name);
    if (value) headers.set(name, value);
  }
  const send = (body, status) => new Response(request.method === 'HEAD' ? null : body, { status, headers });
  let { body } = answer;
  let size = Number(headers.get('Content-Length'));
  if (answer.status === 200 && asked && !size) {
    // Sent without its length: a part cannot be named without the whole, so it is counted first.
    const bytes = await answer.arrayBuffer();
    size = bytes.byteLength;
    body = new Response(bytes).body;
  }
  const range = answer.status === 200 && asked && size ? parseRange(asked, size) : null;
  if (range === null) {
    if (!answer.ok) headers.set('Cache-Control', 'no-store');
    return send(body, answer.status);
  }
  if (range === 'unsatisfiable') {
    await body?.cancel();
    headers.set('Content-Range', `bytes */${size}`);
    headers.set('Cache-Control', 'no-store');
    headers.delete('Content-Length');
    return new Response(null, { status: 416, headers });
  }
  const length = range.end - range.start + 1;
  headers.set('Content-Range', `bytes ${range.start}-${range.end}/${size}`);
  headers.set('Content-Length', String(length));
  return send(cut(body, range.start, length), 206);
}

export async function onRequest({ request, env }) {
  const reads = request.method === 'GET' || request.method === 'HEAD';
  if (!reads || !/\.mp4$/i.test(new URL(request.url).pathname)) return env.ASSETS.fetch(request);

  const kept = FROM_MEDIA[new URL(request.url).pathname];
  if (kept) return fromMedia(request, kept);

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
