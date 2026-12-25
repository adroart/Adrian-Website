/**
 * Post-build: give every public route its own <head>.
 *
 * The app sets titles and OG tags from React, after hydration. Google runs that;
 * Facebook, Instagram, WhatsApp, iMessage, Pinterest, Slack and X do not. Before this
 * script existed, all 259 URLs in the sitemap shared one title, one description, and one
 * og:image that pointed at a file named `placeholders/hero-wide-1` — so every share of
 * every artwork rendered as the same anonymous card.
 *
 * The mechanism is the one already proven by generate-og-pages.ts: write a flat .html
 * file per route into dist/. Cloudflare Pages' HTML extension stripping serves
 * dist/creations/amphibian-dream.html for /creations/amphibian-dream, and static file
 * matching runs BEFORE the _redirects catch-all, so the crawler gets the right tags on
 * the first byte with no JavaScript. The file carries the same bundle as index.html, so
 * React hydrates and takes over exactly as before.
 *
 * Run after `vite build` (wired into the `build` script in package.json).
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { FULL_ARCHIVE, MULTIDIMENSIONAL_CATEGORIES } from '../data/mockData';
import { SERIES_PAGES } from '../data/seriesPages';
import { SEO_BY_ROUTE } from '../useSeoMeta';
import { ulMetaDescription, ulMetaTitle } from '../utils/universalLanguage';
import { STORIES } from '../data/generatedStories';
import { pieceSlug } from '../utils/pieceSlug';
import type { Artwork } from '../types';
import { V2_HEADS, v2RouteMeta, v2RoutesInBuild } from '../data/v2/routeMeta';

const DIST = join(process.cwd(), 'dist');
const SITE = 'https://adrianrasmussen.com';
/** 1200x630 social card crop. */
const media = (publicId: string, query: string) => `${SITE}/media/image/${publicId.split('/').map(encodeURIComponent).join('/')}?${query}`;
const og = (publicId: string) => media(publicId, 'w=1200&h=630&format=jpg');
/** Square crop — Pinterest and WhatsApp both prefer it for a single object. */
const ogSquare = (publicId: string) => media(publicId, 'w=1200&h=1200&format=jpg');

/** A media id cropped for sharing, or one of this site's own files as it is. */
const ogFor = (image: string) => (image.startsWith('/') ? `${SITE}${image}` : og(image));

const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Trim to a whole word under `max`, appending an ellipsis only if we actually cut. */
function clamp(text: string, max = 155): string {
    const flat = text.replace(/\s+/g, ' ').trim();
    if (flat.length <= max) return flat;
    const cut = flat.slice(0, max - 1);
    return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:.]$/, '') + '…';
}

interface Route {
    /** Path without leading slash. '' means the site root. */
    path: string;
    title: string;
    description: string;
    image: string;
    /** 'website' for indexes, 'article' for writings, 'product' for a purchasable piece. */
    ogType?: string;
    /** Extra JSON-LD blocks, already objects. */
    schema?: unknown[];
}

/* ─── Build the route list from the real catalog ─────────────────────────── */

const routes: Route[] = [];
const V2 = v2RoutesInBuild();

/* Home. The placeholder OG image is replaced with an actual piece — the site's
   own front door was sharing as a stock crop of a file called "placeholder". */
const homeHero = FULL_ARCHIVE.find(a => a.featured && a.coverImage) ?? FULL_ARCHIVE[0];
routes.push({
    path: '',
    title: 'Adrian Rasmussen | Bringing the Formless into Form',
    description:
        'Multi-dimensional wooden sculptures, sacred geometry, and immersive installations. ' +
        'Original work from the studio, made to order or ready to ship.',
    image: og(homeHero.coverImage),
});

/* Static pages. */
const STATIC: Array<[string, string, string]> = [
    [
        'creations',
        'Creations | Adrian Rasmussen',
        'Multi-dimensional wooden sculptures, illuminated works, jewelry and objects. Browse the full body of work, filter by what is ready to ship.',
    ],
    [
        'about',
        'About | Adrian Rasmussen',
        'I create art and spaces of presence and connection. Multi-dimensional wooden sculptures with original paintings, light, and crystals.',
    ],
    [
        'inquire',
        'Commissions | Adrian Rasmussen',
        'I take on a small number of commissions each year. Personal pieces for a home or altar, and spatial work that transforms a whole environment.',
    ],
    [
        'writings',
        'Writings | Adrian Rasmussen',
        'Essays and field notes from the studio. On sacred geometry, material, ceremony, and the practice of making.',
    ],
    [
        'poetry',
        'Poetry | Adrian Rasmussen',
        'Poems given voice through music. Written in notebooks, in margins, in the quiet after ceremony.',
    ],
    [
        'oracle',
        'The Oracle | Adrian Rasmussen',
        'The 64 Universal Language pieces also live as an oracle deck at mandalacodes.com. One creator, two doors into the same work.',
    ],
];
for (const [path, title, description] of STATIC) {
    routes.push({ path, title, description, image: og(homeHero.coverImage) });
}

/* Series pages, headed by the page's own words. */
for (const [slug, words] of Object.entries(SERIES_PAGES)) {
    const tile = MULTIDIMENSIONAL_CATEGORIES.find((sub) => 'slug' in sub && sub.slug === slug);
    routes.push({
        path: `creations/multidimensional-art/${slug}`,
        title: `${words.title} | Adrian Rasmussen`,
        description: clamp(words.description),
        image: og(tile?.image ?? homeHero.coverImage),
    });
}

/* Pages with a fixed head in useSeoMeta. Without a file of their own they were
   served the home page's, canonical address included. */
for (const path of ['creations/multidimensional-art', 'creations/illuminated-works', 'privacy', 'terms']) {
    const words = SEO_BY_ROUTE[`/${path}`];
    routes.push({ path, title: words.title, description: clamp(words.description), image: og(homeHero.coverImage) });
}

/* Every piece — under its canonical slug, and again under its legacy catalog id so
   links shared before the slug change still arrive with the right card. */
function pieceRoute(art: Artwork, path: string, canonicalPath: string): Route {
    const priced = typeof art.price === 'number' && art.price > 0;
    const sold = art.availability === 'SOLD';
    const isUL = art.series === 'Universal Language';
    const detail = [art.dimensions, art.material, art.year].filter(Boolean).join(' · ');

    const schema: unknown[] = [
        {
            '@context': 'https://schema.org',
            '@type': 'VisualArtwork',
            name: art.title,
            description: clamp(art.description, 300),
            url: `${SITE}${canonicalPath}`,
            image: ogSquare(art.coverImage),
            creator: { '@type': 'Person', name: 'Adrian Rasmussen', url: `${SITE}/about` },
            ...(art.year && { dateCreated: art.year }),
            ...(art.material && { artMedium: art.material }),
            ...(art.dimensions && { size: art.dimensions }),
            ...(art.series && { isPartOf: { '@type': 'Collection', name: `${art.series} Series` } }),
            ...(priced && {
                offers: {
                    '@type': 'Offer',
                    price: art.price,
                    priceCurrency: 'USD',
                    // S2: nothing says it is in stock without a counted original, and the build cannot
                    // see the count. Every work can be made in the size asked for (S6).
                    availability: sold ? 'https://schema.org/SoldOut' : V2 ? 'https://schema.org/MadeToOrder' : 'https://schema.org/InStock',
                    url: `${SITE}${canonicalPath}`,
                    seller: { '@type': 'Person', name: 'Adrian Rasmussen' },
                },
            }),
        },
    ];
    // The way down to the piece, for search results: Works, its series, the piece. Version 2's words for the menu.
    if (V2) {
        const crumbs = [
            { name: 'Works', item: `${SITE}/creations` },
            ...(art.series ? [{ name: art.series, item: `${SITE}/creations?view=all&series=${encodeURIComponent(art.series)}` }] : []),
            { name: art.title, item: `${SITE}${canonicalPath}` },
        ];
        schema.push({
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, ...c })),
        });
    }

    return {
        path,
        title: `${isUL ? ulMetaTitle(art) : art.title} | Adrian Rasmussen`,
        description: isUL
            ? ulMetaDescription(art)
            : clamp(
                art.description ||
                    `${art.title}. ${detail || 'Original multi-dimensional work by Adrian Rasmussen.'}`,
            ),
        image: ogSquare(art.coverImage),
        ogType: priced && !sold ? 'product' : 'website',
        schema,
    };
}

for (const art of FULL_ARCHIVE) {
    if (!art.coverImage) continue;
    const slug = pieceSlug(art);
    const canonical = `/creations/${slug}`;
    routes.push(pieceRoute(art, `creations/${slug}`, canonical));
    // Legacy id URL: same card, but canonical still points at the slug.
    if (art.id.toLowerCase() !== slug) {
        routes.push(pieceRoute(art, `creations/${art.id}`, canonical));
    }
}

/* Writings. */
for (const story of STORIES) {
    if (!story.slug) continue;
    routes.push({
        path: `writings/${story.slug}`,
        title: `${story.title} | Adrian Rasmussen`,
        description: clamp(story.excerpt ?? story.subtitle ?? story.title),
        image: story.image ? og(story.image) : og(homeHero.coverImage),
        ogType: 'article',
        schema: [
            {
                '@context': 'https://schema.org',
                '@type': 'Article',
                headline: story.title,
                description: clamp(story.excerpt ?? story.title, 300),
                url: `${SITE}/writings/${story.slug}`,
                ...(story.image && { image: og(story.image) }),
                ...(story.date && { datePublished: story.date }),
                author: { '@type': 'Person', name: 'Adrian Rasmussen', url: `${SITE}/about` },
                publisher: { '@type': 'Person', name: 'Adrian Rasmussen' },
            },
        ],
    });
}

/* Version 2 (backlog BP5), only in a build with it switched on: its new rooms,
   and its own words for the pages the live site has too. */
if (V2) {
    for (const r of [...V2_HEADS, ...v2RouteMeta()]) {
        const route = { path: r.path, title: r.title, description: clamp(r.description), image: r.image ? ogFor(r.image) : og(homeHero.coverImage) };
        const at = routes.findIndex(x => x.path === r.path);
        if (at === -1) routes.push(route);
        else routes[at] = { ...routes[at], ...route };
    }
}

/* ─── Emit ───────────────────────────────────────────────────────────────── */

const templatePath = join(DIST, 'index.html');
if (!existsSync(templatePath)) {
    console.error('✗ prerender-meta: dist/index.html not found. Run vite build first.');
    process.exit(1);
}
const template = readFileSync(templatePath, 'utf-8');

function render(route: Route): string {
    const canonical = `${SITE}/${route.path}`.replace(/\/$/, '') || SITE;
    const title = esc(route.title);
    const description = esc(route.description);
    const image = esc(route.image);

    let html = template;

    html = html.replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`);
    html = html.replace(
        /(<meta name="description"\s+content=")[^"]*(")/,
        `$1${description}$2`,
    );
    html = html.replace(/(<meta property="og:title"\s+content=")[^"]*(")/, `$1${title}$2`);
    html = html.replace(
        /(<meta property="og:description"\s+content=")[^"]*(")/,
        `$1${description}$2`,
    );
    html = html.replace(/(<meta property="og:image"\s+content=")[^"]*(")/, `$1${image}$2`);
    html = html.replace(/(<meta name="twitter:title"\s+content=")[^"]*(")/, `$1${title}$2`);
    html = html.replace(
        /(<meta name="twitter:description"\s+content=")[^"]*(")/,
        `$1${description}$2`,
    );
    html = html.replace(/(<meta name="twitter:image"\s+content=")[^"]*(")/, `$1${image}$2`);

    if (route.ogType) {
        html = html.replace(/(<meta property="og:type"\s+content=")[^"]*(")/, `$1${route.ogType}$2`);
    }

    // The template says 1200x630. Say the real size, or say nothing: a wrong one is letterboxed by Slack and WhatsApp.
    if (route.image.includes('h=1200')) {
        html = html.replace(/(<meta property="og:image:height"\s+content=")[^"]*(")/, (_, before, after) => `${before}1200${after}`);
    } else if (!route.image.includes('h=630')) {
        html = html.replace(/\s*<meta property="og:image:(?:width|height)"[^>]*>/g, '');
    }

    const head: string[] = [`    <meta property="og:url" content="${esc(canonical)}" />`,
                           `    <link rel="canonical" href="${esc(canonical)}" />`];
    for (const block of route.schema ?? []) {
        head.push(
            `    <script type="application/ld+json">\n${JSON.stringify(block, null, 2).replace(
                /</g,
                '\\u003c',
            )}\n    </script>`,
        );
    }
    html = html.replace('</head>', `${head.join('\n')}\n  </head>`);

    return html;
}

let written = 0;
for (const route of routes) {
    const rel = route.path === '' ? 'index.html' : `${route.path}.html`;
    const out = join(DIST, rel);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, render(route), 'utf-8');
    written++;
}

const pieces = routes.filter(r => r.ogType === 'product').length;
console.log(
    `✓ prerender-meta: ${written} routes with their own head ` +
        `(${pieces} purchasable pieces carry Product/Offer schema)`,
);
