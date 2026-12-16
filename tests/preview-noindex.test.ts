import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isLiveHost } from '../useSeoMeta';

describe('previews are never indexed', () => {
  const headers = readFileSync('public/_headers', 'utf8');
  it('sends X-Robots-Tag noindex on pages.dev previews and branch hosts, not on the live domain', () => {
    for (const host of ['https://:project.pages.dev/*', 'https://:version.:project.pages.dev/*', 'https://dev.adrianrasmussen.com/*', 'https://v2.adrianrasmussen.com/*']) {
      const at = headers.indexOf(`${host}\n`);
      assert.ok(at >= 0, host);
      assert.match(headers.slice(at, at + 120), /X-Robots-Tag: noindex, nofollow/, host);
    }
    assert.doesNotMatch(headers, /^https:\/\/(www\.)?adrianrasmussen\.com\/\*/m);
  });
  it('adds a robots noindex meta tag on any host but the live domain', () => {
    const html = readFileSync('index.html', 'utf8');
    assert.match(html, /h!=='adrianrasmussen\.com'&&h!=='www\.adrianrasmussen\.com'/);
    assert.match(html, /content='noindex, nofollow'/);
  });
  it('only the live domain counts as live for the robots tag the pages set', () => {
    assert.equal(isLiveHost('adrianrasmussen.com'), true);
    assert.equal(isLiveHost('www.adrianrasmussen.com'), true);
    for (const h of ['v2.adrian-website-421.pages.dev', 'adrian-website-421.pages.dev', 'dev.adrianrasmussen.com']) assert.equal(isLiveHost(h), false, h);
  });
});
