/**
 * adrianrasmussen.com/v2: version 2, beside the current site.
 *
 * A pass-through to the `v2` branch's preview, so whatever is merged into v2
 * shows here by itself once Cloudflare has built it. It uses the preview's own
 * database, files and settings, never the live ones. The current site's code
 * is not involved: Cloudflare sends only /v2 and /v2/* here (wrangler.v2.toml).
 *
 * To take it down: `npx wrangler delete -c wrangler.v2.toml`. It must be taken
 * down before version 2 replaces the current site, because version 2 keeps its
 * own files under /v2/ (canon/launch-plan.md, Stage 13).
 *
 * What it does on the way through:
 *   - takes /v2 off the address going in, and puts it back on redirects and on
 *     the page's own links and files coming out;
 *   - tells the page where it is (utils/v2/mount.ts does the rest);
 *   - keeps the two sites' sign-ins apart. The preview never receives a live
 *     cookie, and its own cookies are renamed and belong to /v2 only;
 *   - says noindex on every answer.
 */
// Not exported: a Worker module may only export functions.
const MOUNT = '/v2';
const UPSTREAM = 'https://v2.adrian-website-421.pages.dev';
const COOKIE = 'v2.';

/** The preview's own cookies, under the names it knows. Everything else stays behind. */
export function cookiesIn(header) {
  return (header || '').split(/;\s*/).filter((c) => c.startsWith(COOKIE)).map((c) => c.slice(COOKIE.length)).join('; ');
}

export function cookieOut(value) {
  const [pair, ...rest] = value.split(/;\s*/);
  const kept = rest.filter((part) => !/^(path|domain)=/i.test(part));
  return [`${COOKIE}${pair}`, `Path=${MOUNT}`, ...kept].join('; ');
}

/** A redirect from the preview, as an address under /v2. Other sites and /media/ are left alone. */
export function locationOut(value, upstream) {
  const path = value.startsWith(`${upstream}/`) || value === upstream ? value.slice(upstream.length) || '/' : value;
  if (!path.startsWith('/') || path.startsWith('//') || path.startsWith('/media/')) return value;
  return `${MOUNT}${path}`;
}

export function pageOut(html) {
  return html
    .replace(/(\s(?:src|href)=")\/(?!\/|media\/|v2[/"])/g, `$1${MOUNT}/`)
    .replace(/<head([^>]*)>/i, `<head$1><meta name="robots" content="noindex, nofollow"><script>window.__V2_MOUNT__=${JSON.stringify(MOUNT)}</script>`);
}

const isPage = (response) => /^text\/html\b/i.test(response.headers.get('Content-Type') || '');

export async function handle(request, env = {}, ask = fetch) {
  const upstream = env.UPSTREAM || UPSTREAM;
  const url = new URL(request.url);
  if (url.pathname !== MOUNT && !url.pathname.startsWith(`${MOUNT}/`)) return new Response('Not found', { status: 404 });
  const path = url.pathname.slice(MOUNT.length) || '/';

  const headers = new Headers(request.headers);
  headers.delete('Host');
  const cookies = cookiesIn(headers.get('Cookie'));
  if (cookies) headers.set('Cookie', cookies); else headers.delete('Cookie');
  // The preview checks that a request comes from its own pages. Only this site's own pages may speak for it.
  if (headers.get('Origin') === url.origin) headers.set('Origin', upstream);
  const referer = headers.get('Referer');
  if (referer && (referer === url.origin || referer.startsWith(`${url.origin}/`))) {
    headers.set('Referer', upstream + (referer.slice(url.origin.length).replace(/^\/v2(?=[/?#]|$)/, '') || '/'));
  }

  // Google sends people back to the preview's own address, where the sign-in
  // begun here is unknown. So its button stays hidden; a code by email and a
  // password both work.
  if (path === '/api/auth/config') {
    return Response.json({ google: false }, { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
  }

  const reads = request.method === 'GET' || request.method === 'HEAD';
  const body = reads ? undefined : request.body;
  const get = (to) => ask(new Request(`${upstream}${to}${url.search}`, {
    method: request.method, headers, body, redirect: 'manual', ...(body ? { duplex: 'half' } : {}),
  }));

  // Version 2's own files live in public/v2, so /v2/film/x.mp4 is already their
  // whole address. A missing file comes back as the app's page; then it is an
  // ordinary address under the mount.
  let answer = null;
  if (reads && /\.[a-z0-9]+$/i.test(path) && !/^\/(assets|api)\//.test(path)) {
    answer = await get(`${MOUNT}${path}`);
    if (isPage(answer) || (answer.status >= 300 && answer.status < 400 && answer.status !== 304)) {
      await answer.body?.cancel();
      answer = null;
    }
  }
  answer ||= await get(path);

  const out = new Headers(answer.headers);
  out.set('X-Robots-Tag', 'noindex, nofollow');
  const setCookies = answer.headers.getSetCookie?.() ?? [];
  out.delete('Set-Cookie');
  for (const cookie of setCookies) out.append('Set-Cookie', cookieOut(cookie));
  const location = out.get('Location');
  if (location) out.set('Location', locationOut(location, upstream));

  if (!isPage(answer) || !answer.body || request.method === 'HEAD') {
    return new Response(answer.body, { status: answer.status, statusText: answer.statusText, headers: out });
  }
  for (const name of ['Content-Length', 'Content-Encoding', 'ETag', 'Last-Modified']) out.delete(name);
  return new Response(pageOut(await answer.text()), { status: answer.status, statusText: answer.statusText, headers: out });
}

export default { fetch: (request, env) => handle(request, env) };
