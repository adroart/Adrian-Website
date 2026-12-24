import { useEffect, useLayoutEffect } from 'react';
import { siteHost } from './utils/v2/mount';

interface SeoConfig {
  title: string;
  description: string;
  robots?: string; // when set, written to <meta name="robots">. Use 'noindex, nofollow' to hide from search engines.
}

/** Also read by scripts/prerender-meta.ts, for the pages that have no other head of their own. */
export const SEO_BY_ROUTE: Record<string, SeoConfig> = {
  '/': {
    title: 'Adrian Rasmussen | Bringing the Formless into Form',
    description:
      'Multidimensional art, sacred geometry sculptures, and immersive installations by Adrian Rasmussen.',
  },
  '/creations': {
    title: 'Creations | Adrian Rasmussen',
    description:
      'Explore multidimensional sculptures, sacred geometry art, laser cut pieces, jewelry, oracle cards, tables, and immersive installations by Adrian Rasmussen.',
  },
  '/creations/illuminated-works': {
    title: 'Illuminated Works | Adrian Rasmussen',
    description:
      'Layered wood sculpture with embedded light. Pieces that reveal a second life after dark.',
  },
  '/creations/multidimensional-art': {
    title: 'Multidimensional Art | Adrian Rasmussen',
    description:
      'Universal Language, Mandala, Light Codes, and Signature Pieces. Windows into the infinite.',
  },
  '/creations/multidimensional-art/universal-language': {
    title: 'Universal Language | Mandala Art by Adrian Rasmussen',
    description:
      'Sixty-four original airbrushed paintings on laser-cut wood. Each piece connected to a hexagram of the I Ching and a corresponding Gene Key. A complete mandala series by Adrian Rasmussen.',
  },
  '/oracle/universal-language': {
    title: 'Universal Language Oracle | Adrian Rasmussen',
    description:
      'Sixty-four cards. Each carrying a hexagram of the I Ching, a Gene Key, and a gate from Human Design. A complete system for working with the cycle of changes. By Adrian Rasmussen.',
  },
  '/oracle/the-systems': {
    title: 'The Three Systems | Adrian Rasmussen',
    description:
      'A lineage of changes. The I Ching, the Gene Keys, and Human Design, with respect to the originators and translators whose work the Universal Language Oracle stands inside of.',
  },
  '/writings': {
    title: 'Writings | Adrian Rasmussen',
    description:
      'Essays and presentations on sacred geometry, Ye Ming Zhu crystals, the creative practice, and the artistic path. Living Knowledge by Adrian Rasmussen.',
  },
  '/about': {
    title: 'About | Adrian Rasmussen',
    description:
      'Adrian Rasmussen is a multidimensional artist creating sacred geometry sculptures, installations, and spaces.',
  },
  '/inquire': {
    title: 'Inquire | Adrian Rasmussen',
    description:
      'Commission a custom piece by Adrian Rasmussen. From personal sacred geometry talismans to large-scale installations and immersive environment designs.',
  },
  '/shop': {
    title: 'Shop | Adrian Rasmussen',
    description:
      'Shop ready-to-ship sacred geometry art, multidimensional sculptures, laser cut pieces, handcrafted jewelry, and unique creations by Adrian Rasmussen.',
  },
  '/welcome': {
    title: 'Adrian Rasmussen | Bringing the Formless into Form',
    description:
      'Multidimensional art by Adrian Rasmussen. Explore creations, writings, and commissions.',
  },
  '/atlas': {
    title: 'Atlas | Adrian Rasmussen',
    description: 'Every piece is on a shared map from the day it is made, beginning at the studio in Bali. See the atlas on mandalacodes.com.',
  },
  '/privacy': {
    title: 'Privacy Policy | Adrian Rasmussen',
    description: 'Privacy policy for adrianrasmussen.com.',
  },
  '/account': {
    title: 'Your account | Adrian Rasmussen',
    description: 'Your account at adrianrasmussen.com.',
    robots: 'noindex, nofollow',
  },
  '/admin': {
    title: 'Admin | Adrian Rasmussen',
    description: 'Admin at adrianrasmussen.com.',
    robots: 'noindex, nofollow',
  },
  '/terms': {
    title: 'Terms of Service | Adrian Rasmussen',
    description: 'Terms of service for adrianrasmussen.com.',
  },
};

function setMeta(selector: string, content: string) {
  const el = document.querySelector<HTMLMetaElement>(selector);
  if (el) {
    el.content = content;
  }
}

const SUBCATEGORY_NAMES: Record<string, string> = {
  'universal-language': 'Universal Language',
  'mandala': 'Mandala',
  'light-codes': 'Light Codes',
  'signature-pieces': 'Signature Pieces',
};

function resolveConfig(pathname: string): SeoConfig | null {
  if (SEO_BY_ROUTE[pathname]) return SEO_BY_ROUTE[pathname];

  if (pathname.startsWith('/account/')) return SEO_BY_ROUTE['/account'];
  if (pathname.startsWith('/admin/')) return SEO_BY_ROUTE['/admin'];

  // Dynamic: /creations/multidimensional-art/:subcategory
  if (pathname.startsWith('/creations/multidimensional-art/')) {
    const slug = pathname.split('/').pop() ?? '';
    const name = SUBCATEGORY_NAMES[slug] ?? slug;
    return {
      title: `${name} | Multidimensional Art | Adrian Rasmussen`,
      description: `Explore the ${name} series. Multidimensional artworks by Adrian Rasmussen.`,
    };
  }

  // No entry: the page component owns its title and description (useMetaTags).
  return null;
}

function setCanonical(url: string) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = url;
}

function setOgUrl(url: string) {
  let meta = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('property', 'og:url');
    document.head.appendChild(meta);
  }
  meta.content = url;
}

const SITE_ORIGIN = 'https://adrianrasmussen.com';

function resolveCanonical(pathname: string): string {
  // Backwards-compat: /universal-language/:number paths canonicalize to /oracle/universal-language/:number
  if (/^\/universal-language\//.test(pathname)) {
    return `${SITE_ORIGIN}/oracle${pathname}`;
  }
  return `${SITE_ORIGIN}${pathname === '/' ? '' : pathname}`;
}

/** Only the live domain may be indexed. Previews and branch hosts always say noindex (see public/_headers). */
export function isLiveHost(hostname: string): boolean {
  return hostname === 'adrianrasmussen.com' || hostname === 'www.adrianrasmussen.com';
}

/**
 * Addresses that are private, personal or reached only by a link someone was
 * sent. They are never offered to search engines, on any host.
 */
const PRIVATE_PREFIXES = ['/admin', '/account', '/invoice', '/viewing', '/qr', '/collector', '/door', '/keystatic', '/order-confirmed', '/font-preview'];

/** A keeper's own walks from a piece (its garden, registering it), and the guests' words on its wall: for the people there, not for search. */
const PEOPLES_OWN = /^\/(?:creations\/[^/]+\/(?:garden|begin)|wall\/[^/]+)\/?$/;

export function isPrivatePath(pathname: string): boolean {
  return PEOPLES_OWN.test(pathname) || PRIVATE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** How many mounted pages say "this address has nothing" (components/NotFound.tsx). */
let notFoundMounted = 0;

/**
 * A page that stands in for a missing address calls this, so the app can tell
 * search engines not to index it. The site answers every address with the app
 * shell and a 200, so without this a wrong address reads as a real page.
 * It runs as a layout effect on purpose: those run before useSeoMeta's effect
 * in the App above, which is where robots is written.
 */
export function useNotFoundRobots() {
  useLayoutEffect(() => {
    notFoundMounted += 1;
    setRobots('noindex, follow');
    return () => { notFoundMounted -= 1; };
  }, []);
}

/** What robots should say for an address: its own setting, else private and missing pages are hidden. */
export function robotsFor(pathname: string, configured?: string, missing = false): string {
  if (configured) return configured;
  if (isPrivatePath(pathname)) return 'noindex, nofollow';
  return missing ? 'noindex, follow' : 'index, follow';
}

function setRobots(content: string) {
  const host = siteHost();
  if (host !== undefined && !isLiveHost(host) && host !== 'localhost' && host !== '127.0.0.1') {
    content = 'noindex, nofollow';
  }
  let meta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', 'robots');
    document.head.appendChild(meta);
  }
  meta.content = content;
}

export function useSeoMeta(pathname: string) {
  useEffect(() => {
    const config = resolveConfig(pathname);
    const canonicalUrl = resolveCanonical(pathname);

    // A page that set its own title and description (useMetaTags) keeps them, and
    // so does an address with no entry here.
    if (config && document.documentElement.dataset.pageTitle !== pathname) {
      document.title = config.title;
      setMeta('meta[name="description"]', config.description);
      setMeta('meta[property="og:title"]', config.title);
      setMeta('meta[property="og:description"]', config.description);
      setMeta('meta[name="twitter:title"]', config.title);
      setMeta('meta[name="twitter:description"]', config.description);
    }
    setCanonical(canonicalUrl);
    setOgUrl(canonicalUrl);
    setRobots(robotsFor(pathname, config?.robots, notFoundMounted > 0));
  }, [pathname]);
}
