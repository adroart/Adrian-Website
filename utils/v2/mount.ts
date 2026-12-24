/**
 * Version 2 under an address of its own on the live domain:
 * adrianrasmussen.com/v2, beside the current site (canon/launch-plan.md).
 *
 * workers/v2-mount.js serves the `v2` branch's preview there. It writes
 * window.__V2_MOUNT__ = '/v2' into the page, and that is the only signal: on
 * every other host MOUNT is '' and nothing in this file does anything.
 *
 * While mounted, an address that starts at the root belongs to the current
 * site. So the router gets MOUNT as its basename, and requests and plain links
 * written as '/api/...' or '/shop' are moved under the mount here, once, so no
 * page has to know. Three kinds stay as written: '/media/...' (the shared
 * picture Worker), '/cdn-cgi/...' (Cloudflare's own, such as its visitor
 * counter) and addresses already under the mount.
 */

declare global {
  interface Window { __V2_MOUNT__?: string }
}

const given = typeof window === 'undefined' ? '' : window.__V2_MOUNT__ ?? '';

/** '/v2' while mounted, otherwise ''. */
export const MOUNT: string = /^\/[a-z0-9-]+$/.test(given) ? given : '';

const under = (path: string, mount: string) => path === mount || /^[/?#]/.test(path.slice(mount.length)) && path.startsWith(mount);

/** A root address as the browser must ask for it. Anything else is returned untouched. */
export function withMount(path: string, mount: string = MOUNT): string {
  if (!mount || !path.startsWith('/') || path.startsWith('//')) return path;
  if (path.startsWith('/media/') || path.startsWith('/cdn-cgi/') || under(path, mount)) return path;
  return `${mount}${path}`;
}

/** The address as the router knows it: the browser's pathname without the mount. */
export function routePath(pathname: string, mount: string = MOUNT): string {
  if (!mount || !under(pathname, mount)) return pathname;
  return pathname.slice(mount.length) || '/';
}

/** The host the version 2 switch and the search rules should judge by. Mounted, it is a preview. */
export function siteHost(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  return MOUNT ? 'v2.mounted' : window.location.hostname;
}

/** Where links made here to be shared should begin. */
export function siteOrigin(): string {
  return typeof window === 'undefined' ? '' : `${window.location.origin}${MOUNT}`;
}

/** The same request, moved under the mount when it is for this site. */
export function mountedUrl(url: string, origin: string, mount: string = MOUNT): string {
  if (url.startsWith('/')) return withMount(url, mount);
  if (url.startsWith(`${origin}/`)) return `${origin}${withMount(url.slice(origin.length), mount)}`;
  return url;
}

function install() {
  const { origin } = window.location;
  const move = (url: string) => mountedUrl(url, origin);

  const fetchBefore = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    if (input instanceof Request) {
      const to = move(input.url);
      return fetchBefore(to === input.url ? input : new Request(to, input), init);
    }
    return fetchBefore(move(String(input)), init);
  };

  const openBefore = XMLHttpRequest.prototype.open as (...args: unknown[]) => void;
  XMLHttpRequest.prototype.open = function open(this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]) {
    openBefore.call(this, method, move(String(url)), ...(rest.length ? rest : [true]));
  } as typeof XMLHttpRequest.prototype.open;

  if (navigator.sendBeacon) {
    const beaconBefore = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = (url, data) => beaconBefore(move(String(url)), data);
  }

  // Router links already carry the mount. A plain <a href="/shop"> gets it the
  // moment it is reached for, before the browser reads where it leads.
  const settle = (event: Event) => {
    const link = event.target instanceof Element ? event.target.closest('a[href^="/"]') : null;
    const href = link?.getAttribute('href');
    if (link && href && withMount(href) !== href) link.setAttribute('href', withMount(href));
  };
  for (const kind of ['pointerover', 'pointerdown', 'focusin', 'click', 'auxclick', 'contextmenu']) {
    document.addEventListener(kind, settle, true);
  }
}

if (MOUNT) install();
