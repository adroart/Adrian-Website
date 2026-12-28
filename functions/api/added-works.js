/**
 * GET /api/added-works: the works Adrian added in Studio and chose to show, as
 * the small script index.html runs before the site (utils/addedWorks.ts).
 *
 * Public, and holds nothing that is not on the works' own pages: a draft never
 * appears here. It always answers with a script that runs. If the list cannot
 * be read the site is simply as it was built.
 */
import { readAddedWorks, shownWorks } from './_lib/addedWorks.js';

const PUBLIC_FIELDS = ['id', 'title', 'family', 'photos', 'sizes', 'made', 'material', 'year', 'light', 'words'];

export async function onRequestGet({ env }) {
  let works = [];
  let cache = 'public, max-age=60, stale-while-revalidate=600';
  try {
    works = shownWorks(await readAddedWorks(env)).map((work) => Object.fromEntries(PUBLIC_FIELDS.map((name) => [name, work[name]])));
  } catch {
    cache = 'no-store';
  }
  return new Response(`window.__ADDED_WORKS__=${JSON.stringify(works)};`, {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' },
  });
}
