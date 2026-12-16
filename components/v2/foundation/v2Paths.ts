/**
 * Which paths are version 2 rooms when LAUNCH_FLAGS.artExperience is on.
 * The site shell hides the old navigation, footer and background on these, and
 * the v2 layout draws its own. Everything else, and above all the collector
 * house (/works, /viewing, /account, /qr, /collector), keeps the old shell.
 */
const EXACT = new Set(['/', '/creations', '/gallery', '/making', '/commission', '/about', '/door']);
const PREFIXES = ['/room/', '/gallery/', '/making/', '/commission/'];
const NOT_A_PIECE = new Set(['multidimensional-art', 'illuminated-works', 'oracle-cards']);

export function isV2Path(pathname: string, opts: { enabled: boolean; atlas: boolean }): boolean {
  if (!opts.enabled) return false;
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (EXACT.has(path)) return true;
  if (opts.atlas && path === '/atlas') return true;
  if (PREFIXES.some((p) => path.startsWith(p))) return true;
  const piece = path.match(/^\/creations\/([^/]+)$/);
  return !!piece && !NOT_A_PIECE.has(piece[1]);
}
