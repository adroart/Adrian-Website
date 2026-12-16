import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// Pages gives previews the live bindings unless [env.preview] overrides them.
const config = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
const at = config.search(/^\[env\.preview\]/m);
const live = at < 0 ? config : config.slice(0, at);
const preview = at < 0 ? '' : config.slice(at);
const values = (text, key) =>
  [...text.matchAll(new RegExp(`^${key}\\s*=\\s*"([^"]+)"`, 'gm'))].map((m) => m[1]);

test('preview deployments never bind a live database or bucket', () => {
  for (const key of ['database_id', 'database_name', 'bucket_name']) {
    const liveValues = values(live, key);
    const previewValues = values(preview, key);
    assert.ok(liveValues.length, `live ${key} missing`);
    assert.ok(previewValues.length, `preview ${key} missing`);
    for (const value of previewValues) {
      assert.ok(!liveValues.includes(value), `preview uses live ${key} ${value}`);
    }
  }
});

test('preview deployments keep the bindings the site functions need', () => {
  for (const binding of ['DB', 'MUSIC_BUCKET', 'ARTWORK_REGISTRY_BACKUP']) {
    assert.match(preview, new RegExp(`^binding = "${binding}"`, 'm'));
  }
  assert.match(preview, /^name = "SHARED_ALLOWANCE"/m);
});
