/**
 * Which paths are version 2 rooms when LAUNCH_FLAGS.artExperience is on.
 * The site shell hides the old navigation, footer and background on these, and
 * the v2 layout draws its own. Everything else, and above all the collector
 * house (/works, /viewing, /account, /qr, /collector), keeps the old shell.
 */
const EXACT = new Set(['/', '/creations', '/gallery', '/making', '/commission', '/about', '/studio', '/door', '/words']);
const PREFIXES = ['/room/', '/gallery/', '/making/', '/commission/', '/wall/'];
const NOT_A_PIECE = new Set(['multidimensional-art', 'illuminated-works', 'oracle-cards']);

export function isV2Path(pathname: string, opts: { enabled: boolean; atlas: boolean }): boolean {
  if (!opts.enabled) return false;
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (EXACT.has(path)) return true;
  if (opts.atlas && path === '/atlas') return true;
  if (PREFIXES.some((p) => path.startsWith(p))) return true;
  // A piece, its own making page (P25), its garden (G50) or its registering (G51).
  const piece = path.match(/^\/creations\/([^/]+)(?:\/(?:making|garden|begin))?$/);
  return !!piece && !NOT_A_PIECE.has(piece[1]);
}

/** The caretaker's house and the studio keep their own rooms: no bar, no globe foot (ruling R7). */
const OWN_ROOMS = ['/admin', '/keystatic', '/invoice', '/viewing', '/collector', '/works', '/qr', '/welcome', '/door', '/account'];

/**
 * Pages that are not version 2 rooms yet (Journal, Inquire, Privacy, the
 * old series pages, not found) still wear the version 2 bar and
 * end at the globe when version 2 is on, so a visitor never drops into a
 * second site with a second menu (canon/journeys.md, gap J1).
 */
export function wearsV2Bar(pathname: string, opts: { enabled: boolean; atlas: boolean }): boolean {
  if (!opts.enabled || isV2Path(pathname, opts)) return false;
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (!opts.atlas && (path === '/atlas' || path.startsWith('/atlas/'))) return false;
  return !OWN_ROOMS.some((p) => path === p || path.startsWith(`${p}/`));
}

/**
 * A piece's own light on the Atlas. A link from a piece to the Atlas carries
 * the piece, so nobody has to find the same work twice (canon/journeys.md, J6).
 */
export function atlasLightPath(workId: string): string {
  return `/atlas?light=${encodeURIComponent(workId)}`;
}
