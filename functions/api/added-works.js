/**
 * GET /api/added-works: the works Adrian added in Studio and chose to show, as
 * the small script index.html runs before the site (utils/addedWorks.ts).
 *
 * Public, and holds nothing that is not on the works' own pages: a draft never
 * appears here. It always answers with a script that runs. If the list cannot
 * be read, or is slow to come, the site is simply as it was built: every page
 * waits for this answer before it opens.
 */
import { PATIENCE_MS, readAddedWorks, shownWorks } from './_lib/addedWorks.js';

const PUBLIC_FIELDS = ['id', 'title', 'family', 'photos', 'sizes', 'made', 'material', 'year', 'light', 'words'];

export async function onRequestGet({ env }) {
  let works = [];
  let cache = 'public, max-age=60, stale-while-revalidate=600';
  let timer;
  try {
    const slow = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('slow')), PATIENCE_MS); });
    works = shownWorks(await Promise.race([readAddedWorks(env), slow])).map((work) => Object.fromEntries(PUBLIC_FIELDS.map((name) => [name, work[name]])));
  } catch {
    cache = 'no-store';
  } finally {
    clearTimeout(timer);
  }
  return new Response(`window.__ADDED_WORKS__=${JSON.stringify(works)};`, {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' },
  });
}
