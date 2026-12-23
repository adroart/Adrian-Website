/**
 * Codes engraved in wood cannot be edited (canon/system/permanence.md, ruling D19).
 * If a check here fails, the change would break pieces already in people's homes.
 * Do not change the test to fit: put the address back.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { codeGrid, shortLinkUrl } from '../utils/engravedCode';

const root = new URL('..', import.meta.url).pathname;
const text = (path: string) => readFileSync(join(root, path), 'utf8');
const filesUnder = (dir: string) => readdirSync(join(root, dir), { recursive: true, encoding: 'utf8' })
  .filter((name) => /\.(sql|js|mjs|ts|tsx)$/.test(name)).map((name) => join(dir, name));

describe('engraved codes are permanent', () => {
  it('keep their address in the wood', () => {
    assert.equal(shortLinkUrl('2JU2'), 'HTTPS://ADRIANRASMUSSEN.COM/Q/2JU2');
    assert.equal(codeGrid('2JU2').length, 625);
  });

  it('keep both routes answering, in exactly this spelling', () => {
    assert.ok(readdirSync(join(root, 'functions/Q')).includes('[code].js'), 'functions/Q/[code].js, capital Q');
    assert.ok(readdirSync(join(root, 'functions/qr')).includes('[number].js'), 'functions/qr/[number].js');
    const routes = JSON.parse(text('public/_routes.json')) as { include: string[]; exclude: string[] };
    for (const path of ['/Q/*', '/qr/*']) assert.ok(routes.include.includes(path), `${path} must reach its function`);
    assert.ok(!routes.exclude.some((path) => /^\/(q|qr)?(\/|\*|$)/i.test(path)), 'nothing may exclude them');
  });

  it('keep the pages they lead to', () => {
    const app = text('App.tsx');
    for (const path of ['/works/:id', '/wall/:id']) assert.ok(app.includes(`path="${path}"`), path);
  });

  it('are never deleted by anything in this project', () => {
    const migration = text('migrations/066_short_links.sql');
    for (const trigger of ['short_links_never_deleted', 'short_links_code_fixed', 'short_link_changes_kept']) assert.ok(migration.includes(trigger), trigger);
    const breaking = /(DELETE\s+FROM|DROP\s+TABLE(\s+IF\s+EXISTS)?|ALTER\s+TABLE)\s+["`]?short_link|DROP\s+TRIGGER(\s+IF\s+EXISTS)?\s+["`]?short_link|\.delete\([^)]*short-links/i;
    for (const file of [...filesUnder('migrations'), ...filesUnder('functions'), ...filesUnder('scripts')]) {
      assert.doesNotMatch(text(file), breaking, file);
    }
  });
});
