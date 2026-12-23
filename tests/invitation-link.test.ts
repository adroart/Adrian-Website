import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  buildInvitationLink,
  captureInvitationFromAddressBar,
  clearInvitationToken,
  invitationStorageKey,
  parseInvitationFragment,
  readInvitationToken,
  storeInvitationToken,
} from '../utils/invitationLink.ts';
import { lightsDoorUrl } from '../utils/lightsDoor.ts';
import { InvitationSecret } from '../components/admin/InvitationSecret.tsx';
import { LiveAccountRoom } from '../components/collector/rooms.tsx';

const TOKEN = 'A'.repeat(43);
const CODE = 'AR-7K2M9QXP';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
  };
}

describe('invitation link fragment', () => {
  it('parses only a well-formed single token', () => {
    assert.equal(parseInvitationFragment(`#invitation=${TOKEN}`), TOKEN);
    assert.equal(parseInvitationFragment(`invitation=${TOKEN}`), TOKEN);
    assert.equal(parseInvitationFragment('#invitation=short'), null);
    assert.equal(parseInvitationFragment(`#invitation=${TOKEN}x`), null);
    assert.equal(parseInvitationFragment(`#invitation=${TOKEN}&invitation=${TOKEN}`), null);
    assert.equal(parseInvitationFragment('#other=1'), null);
    assert.equal(parseInvitationFragment(''), null);
  });

  it('builds the link only with a plate code and a well-formed token', () => {
    assert.equal(buildInvitationLink('https://site.test/', CODE, TOKEN), `https://site.test/qr/${CODE}#invitation=${TOKEN}`);
    assert.equal(buildInvitationLink('https://site.test', null, TOKEN), null);
    assert.equal(buildInvitationLink('https://site.test', CODE, 'bad'), null);
  });

  it('stores per piece, reads back, and clears', () => {
    const storage = memoryStorage();
    assert.equal(storeInvitationToken(CODE, TOKEN, storage), true);
    assert.ok(invitationStorageKey(CODE).includes(CODE));
    assert.equal(readInvitationToken(CODE, storage), TOKEN);
    assert.equal(readInvitationToken('AR-ABCDEFGH', storage), null);
    assert.equal(storeInvitationToken(CODE, 'bad', storage), false);
    clearInvitationToken(CODE, storage);
    assert.equal(readInvitationToken(CODE, storage), null);
  });

  it('ignores a stored value that is not a well-formed token', () => {
    const storage = memoryStorage();
    storage.setItem(invitationStorageKey(CODE), 'tampered');
    assert.equal(readInvitationToken(CODE, storage), null);
  });

  it('removes the fragment from the address bar at once and keeps the token for the tab', () => {
    const storage = memoryStorage();
    const calls: string[] = [];
    const kept = captureInvitationFromAddressBar(
      { hash: `#invitation=${TOKEN}`, search: `?instance=${CODE}&ref=qr`, pathname: '/works/UL-101' },
      { replaceState: (_s, _u, url) => { calls.push(String(url)); } },
      { storage },
    );
    assert.equal(kept, TOKEN);
    assert.deepEqual(calls, [`/works/UL-101?instance=${CODE}&ref=qr`]);
    assert.equal(readInvitationToken(CODE, storage), TOKEN);
  });

  it('still removes the fragment when the journey is off or the token is malformed, and keeps nothing', () => {
    for (const [hash, keep] of [[`#invitation=${TOKEN}`, false], ['#invitation=junk', true]] as const) {
      const storage = memoryStorage();
      const calls: string[] = [];
      const kept = captureInvitationFromAddressBar(
        { hash, search: `?instance=${CODE}`, pathname: '/works/UL-101' },
        { replaceState: (_s, _u, url) => { calls.push(String(url)); } },
        { keep, storage },
      );
      assert.equal(kept, null);
      assert.equal(calls.length, 1);
      assert.equal(storage.map.size, 0);
    }
  });

  it('leaves an unrelated fragment alone', () => {
    let touched = false;
    captureInvitationFromAddressBar(
      { hash: '#history', search: '', pathname: '/works/UL-101' },
      { replaceState: () => { touched = true; } },
    );
    assert.equal(touched, false);
  });

  it('keeps the token out of the redirect: the /qr redirect carries no fragment, so the browser keeps its own', () => {
    const source = readFileSync(new URL('../functions/qr/[number].js', import.meta.url), 'utf8');
    assert.doesNotMatch(source, /#invitation|\.hash/);
  });
});

describe('admin invitation secret', () => {
  it('shows the link above the token with a Copy link button when the piece has a plate', () => {
    const html = renderToStaticMarkup(React.createElement(InvitationSecret, {
      token: TOKEN, publicCode: CODE, origin: 'https://site.test',
    }));
    assert.match(html, /Copy this link now\. It cannot be shown again\./);
    assert.ok(html.includes(`https://site.test/qr/${CODE}#invitation=${TOKEN}`));
    assert.match(html, /Copy link/);
    assert.ok(html.indexOf('invitation-link') < html.indexOf('invitation-token'));
  });

  it('falls back to the raw token with one plain sentence when there is no plate', () => {
    const html = renderToStaticMarkup(React.createElement(InvitationSecret, {
      token: TOKEN, publicCode: null, origin: 'https://site.test',
    }));
    assert.match(html, /Copy this token now\. It cannot be shown again\./);
    assert.match(html, /The link appears once the piece has a plate\./);
    assert.doesNotMatch(html, /Copy link|\/qr\//);
    assert.ok(html.includes(TOKEN));
  });
});

describe('the door to the lights', () => {
  const live = (extra: Record<string, unknown>) => ({
    accountEmail: null, displayLocation: null, setDisplayLocation: null, ...extra,
  }) as never;
  const light = { name: 'Ember', colors: ['#ff8800'], updatedAt: 1790000000000, hidden: false };

  it('builds the address from the public code only', () => {
    assert.equal(lightsDoorUrl(CODE), `https://led.mandalacodes.com/#screen=pieces&plate=${CODE}`);
    assert.equal(lightsDoorUrl('not a code'), null);
  });

  it('shows one quiet link in a new tab when the caretaker has a visible light', () => {
    const html = renderToStaticMarkup(React.createElement(LiveAccountRoom, {
      live: live({ light, lightsHref: lightsDoorUrl(CODE) }),
    }));
    assert.match(html, /Open the lights/);
    assert.match(html, /target="_blank"/);
    assert.match(html, /rel="noopener noreferrer"/);
    assert.ok(html.includes(`href="https://led.mandalacodes.com/#screen=pieces&amp;plate=${CODE}"`));
  });

  it('shows nothing without a light, with a hidden light, or without the caretaker href', () => {
    for (const extra of [
      { light: null, lightsHref: lightsDoorUrl(CODE) },
      { light: { ...light, hidden: true }, lightsHref: lightsDoorUrl(CODE) },
      { light, lightsHref: null },
      { light },
    ]) {
      const html = renderToStaticMarkup(React.createElement(LiveAccountRoom, { live: live(extra) }));
      assert.doesNotMatch(html, /Open the lights/);
    }
  });

  it('is only offered to the piece\'s caretaker in the wiring', () => {
    const source = readFileSync(new URL('../components/collector/wired.tsx', import.meta.url), 'utf8');
    assert.match(source, /const lightsHref = isYours && keeperStatus\?\.light && !keeperStatus\.light\.hidden/);
  });

  it('is the brass act on the last claim screen, with the locked way to the page kept as the quiet link', () => {
    const source = readFileSync(new URL('../components/collector/wired.tsx', import.meta.url), 'utf8');
    assert.match(source, /if \(lightsHref\) \{\s+screen\.link = screen\.pill;\s+screen\.linkTo = screen\.to;\s+screen\.pill = LIGHT_DOOR;\s+screen\.pillHref = lightsHref;/);
    const walk = readFileSync(new URL('../components/collector/walk.tsx', import.meta.url), 'utf8');
    assert.match(walk, /window\.open\(screen\.pillHref, '_blank', 'noopener,noreferrer'\)/);
  });
});

describe('invitation wiring', () => {
  const src = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

  it('the letter page opens a kept token automatically and clears it when settled or left', () => {
    const page = src('components/collector/InvitationPage.tsx');
    assert.match(page, /readInvitationToken\(identity\.publicCode\)/);
    assert.match(page, /void runInspect\(stored\)/);
    // redeemed, refused as settled, mismatched piece, and leaving the step
    assert.ok((page.match(/clearInvitationToken\(identity\.publicCode\)/g) ?? []).length >= 5);
    assert.match(page, /const leave = \(\) => \{\s*clearInvitationToken/);
    assert.doesNotMatch(page, /localStorage/);
  });

  it('the journey takes a kept token as the invitation intent and the entry point captures before render', () => {
    assert.match(src('components/collector/wired.tsx'), /readInvitationToken\(props\.identity\.publicCode\) !== null/);
    const entry = src('index.tsx');
    assert.ok(entry.indexOf('captureInvitationFromAddressBar(') < entry.indexOf('createRoot('));
  });

  it('the paid sale review shows the buyer\'s token once from the confirming response only', () => {
    const review = src('components/admin/PaidInvoiceReview.tsx');
    assert.match(review, /invitation\?\.created === true && typeof invitation\.token === 'string'/);
    assert.match(review, /<InvitationSecret/);
    assert.doesNotMatch(review, /localStorage|sessionStorage/);
  });
});
