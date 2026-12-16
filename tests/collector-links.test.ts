import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { normalizeLink, normalizeLinkList, linkLabel as serverLabel } from '../functions/api/_lib/collectorLinks.js';
import { linkLabel, readSharedLinks } from '../utils/sharedLinks.ts';
import { readWallEntry, SAMPLE_WALL } from '../utils/dreamsWall.ts';

describe('a caretaker\'s links', () => {
  it('turns a handle into its address and keeps full addresses', () => {
    assert.deepEqual(normalizeLink('@adrian.art', 'instagram'), { kind: 'instagram', url: 'https://www.instagram.com/adrian.art' });
    assert.deepEqual(normalizeLink('someone', 'tiktok'), { kind: 'tiktok', url: 'https://www.tiktok.com/@someone' });
    assert.deepEqual(normalizeLink('https://instagram.com/name'), { kind: 'instagram', url: 'https://instagram.com/name' });
    assert.deepEqual(normalizeLink('example.com/me'), { kind: 'website', url: 'https://example.com/me' });
    assert.deepEqual(normalizeLink('https://twitter.com/name', 'other'), { kind: 'x', url: 'https://twitter.com/name' });
  });

  it('refuses anything that is not a plain https link', () => {
    for (const bad of ['http://example.com', 'javascript:alert(1)', 'data:text/html,hi', 'https://user:pw@example.com',
      'https://example.com:8080/', 'localhost', 'two words.com', '', 'x'.repeat(400)]) {
      assert.equal(normalizeLink(bad), null, bad);
    }
    assert.equal(normalizeLink('@name'), null, 'a handle needs its kind');
  });

  it('keeps at most eight and refuses unknown fields', () => {
    assert.throws(() => normalizeLinkList(Array.from({ length: 9 }, (_, i) => ({ url: `example.com/${i}` }))), /invalid_links/);
    assert.throws(() => normalizeLinkList([{ url: 'example.com', note: 'x' }]), /invalid_links/);
    assert.equal(normalizeLinkList([{ url: 'example.com' }, { url: 'https://example.com/' }]).length, 1);
  });

  it('shows as @name for a social place and the bare host for a website, the same on both sides', () => {
    const cases = [
      { kind: 'instagram' as const, url: 'https://www.instagram.com/adrian.art/' },
      { kind: 'youtube' as const, url: 'https://www.youtube.com/@studio' },
      { kind: 'website' as const, url: 'https://www.example.com/path' },
    ];
    assert.deepEqual(cases.map(linkLabel), ['@adrian.art', '@studio', 'example.com']);
    assert.deepEqual(cases.map(serverLabel), cases.map(linkLabel));
  });

  it('the wall reader keeps only safe links under a signature', () => {
    assert.deepEqual(readSharedLinks([
      { kind: 'instagram', url: 'https://www.instagram.com/a' },
      { kind: 'website', url: 'javascript:alert(1)' },
      { kind: 'mystery', url: 'https://example.com' },
      { kind: 'website', url: 'http://example.com' },
    ]), [{ kind: 'instagram', url: 'https://www.instagram.com/a' }]);
    const entry = readWallEntry({
      id: 'd', kind: 'dream', body: 'b', sharedAt: '2026-12-16T00:00:00.000Z', artworkId: 'UL-100',
      signedBy: { name: 'N', links: [{ kind: 'website', url: 'https://example.com/' }], email: 'leak@example.com' },
    });
    assert.deepEqual(entry?.signedBy, { name: 'N', links: [{ kind: 'website', url: 'https://example.com/' }] });
  });

  it('preview sample links point only at example domains, never a real account', () => {
    for (const entry of SAMPLE_WALL) {
      for (const link of entry.signedBy?.links ?? []) {
        assert.match(new URL(link.url).hostname, /^example\.(com|net|org)$/);
      }
    }
  });
});
