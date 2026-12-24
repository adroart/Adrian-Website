import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { V2_LAUNCHED, v2Mode, v2On } from '../utils/v2/launch';
import { v2RoutesInBuild } from '../data/v2/routeMeta';
import { isV2Request } from '../functions/gallery.js';

describe('the one switch for version 2 (canon/launch-plan.md)', () => {
  it('is off on the live host until launch, and a preview on a v2 host', () => {
    assert.equal(v2Mode('adrianrasmussen.com', undefined, false), 'off');
    assert.equal(v2Mode('v2.adrian-website-421.pages.dev', undefined, false), 'preview');
    assert.equal(v2Mode('localhost', '1', false), 'preview');
  });

  it('goes live for the public with one line, and never shows them stand-ins', () => {
    assert.equal(v2Mode('adrianrasmussen.com', undefined, true), 'live');
    assert.equal(v2Mode('www.adrianrasmussen.com', undefined, true), 'live');
    // The preview host keeps its stand-ins after launch.
    assert.equal(v2Mode('v2.adrianrasmussen.com', undefined, true), 'preview');
  });

  it('rehearses the launch in one build without flipping the switch', () => {
    assert.equal(v2Mode('localhost', 'live', false), 'live');
    assert.equal(v2Mode('v2.adrian-website-421.pages.dev', 'live', false), 'live');
  });

  it('gives the page, the build scripts and the Functions the same answer', () => {
    for (const launched of [false, true]) {
      for (const env of [undefined, '1', 'live']) {
        const on = v2On('adrianrasmussen.com', env, launched);
        assert.equal(v2RoutesInBuild({ VITE_ART_EXPERIENCE: env }, launched), on, `build ${env} ${launched}`);
        assert.equal(isV2Request(new Request('https://adrianrasmussen.com/gallery'), { VITE_ART_EXPERIENCE: env }, launched), on, `function ${env} ${launched}`);
      }
    }
  });

  it('is read from one place: nothing else tests the host or the variable itself', () => {
    for (const file of ['launchFlags.ts', 'components/v2/foundation/isPreview.ts', 'data/v2/routeMeta.ts', 'functions/gallery.js']) {
      const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      assert.doesNotMatch(code, /startsWith\('v2\.'\)|=== '1'/, file);
    }
  });

  it('is never flipped alone: launching is the switch and the new sitemap together', () => {
    const listed = readFileSync('public/sitemap.xml', 'utf8').includes('<loc>https://adrianrasmussen.com/commission</loc>');
    assert.equal(V2_LAUNCHED, listed, 'V2_LAUNCHED and public/sitemap.xml disagree: run `npm run sitemap` with the switch where you mean it');
  });
});
