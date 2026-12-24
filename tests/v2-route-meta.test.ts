import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { v2RouteMeta, v2RoutesInBuild } from '../data/v2/routeMeta';
import { sitemapEntries } from '../scripts/generate-sitemap';

describe('version 2 route heads and sitemap (backlog BP5)', () => {
  it('names every new room with its own title and description, no dashes', () => {
    const routes = v2RouteMeta();
    for (const p of ['gallery', 'making', 'commission', 'commission/spaces', 'commission/personal']) {
      assert.ok(routes.some((r) => r.path === p), p);
    }
    assert.ok(routes.some((r) => r.path.startsWith('room/')), 'at least one room page');
    assert.equal(new Set(routes.map((r) => r.title)).size, routes.length, 'titles are unique');
    for (const r of routes) {
      assert.match(r.title, / \| Adrian Rasmussen$/);
      assert.doesNotMatch(`${r.title} ${r.description}`, /[–—]|wall art|oracle/i, r.path);
    }
  });

  it('stays out of the live build until version 2 is switched on', () => {
    assert.equal(v2RoutesInBuild({}, false), false);
    assert.equal(v2RoutesInBuild({ VITE_ART_EXPERIENCE: '1' }), true);
    const live = sitemapEntries(false, false).map((e) => e.loc);
    assert.ok(!live.some((l) => l.endsWith('/gallery') || l.includes('/commission') || l.includes('/room/')));
    const v2 = sitemapEntries(false, true).map((e) => e.loc);
    assert.ok(!v2.includes('https://adrianrasmussen.com/gallery'), 'Spaces leads straight into a room, and the room is listed');
    assert.ok(v2.includes('https://adrianrasmussen.com/atlas') && v2.includes('https://adrianrasmussen.com/studio'));
    assert.ok(v2.includes('https://adrianrasmussen.com/commission/personal'));
  });
});
