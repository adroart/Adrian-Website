/**
 * D1 allows much less in one statement than the SQLite these tests run on, so
 * a query can pass every test here and never once work on the site. That
 * happened to the private recovery download and to rebuilding every record.
 * https://developers.cloudflare.com/d1/platform/limits/
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { buildPrivateRecoveryExport } from '../functions/api/_lib/registryRecoveryExport.js';

const FUNCTIONS = new URL('../functions/', import.meta.url);
const PATTERN_BYTES = 50;
const JOINED_SELECTS = 5;

const sources = readdirSync(FUNCTIONS, { recursive: true, encoding: 'utf8' })
  .filter((name) => /\.(js|ts)$/.test(name))
  .map((name) => ({ name, text: readFileSync(new URL(name.replaceAll('[', '%5B').replaceAll(']', '%5D'), FUNCTIONS), 'utf8') }));

/** The most SELECTs joined side by side in one place, not counting those inside brackets of their own. */
export function joinedSelects(sql: string): number {
  const depths = [1];
  let most = 1;
  for (const [token] of sql.matchAll(/'(?:[^']|'')*'|[()]|\b(?:UNION|INTERSECT|EXCEPT)\b/g)) {
    if (token === '(') depths.push(1);
    else if (token === ')') { if (depths.length > 1) depths.pop(); }
    else if (!token.startsWith("'")) most = Math.max(most, depths[depths.length - 1] += 1);
  }
  return most;
}

describe('queries stay inside what D1 allows', () => {
  it('counts joined selects at each level on its own', () => {
    assert.equal(joinedSelects('SELECT 1 UNION SELECT 2 UNION ALL SELECT 3'), 3);
    assert.equal(joinedSelects('SELECT 1 UNION SELECT a FROM (SELECT 2 UNION SELECT 3 UNION SELECT 4)'), 3);
  });

  it('reads the functions', () => assert.ok(sources.length > 100));

  it('never joins more than five selects', () => {
    const over = sources.flatMap(({ name, text }) => [...text.matchAll(/`(?:[^`\\]|\\.)*`/g)]
      .filter(([sql]) => joinedSelects(sql) > JOINED_SELECTS).map(() => name));
    assert.deepEqual(over, []);
  });

  it('asks for the private recovery download within the same limit', async () => {
    const asked: string[] = [];
    const DB = {
      prepare(sql: string) { asked.push(sql); return { all: async () => ({ results: [{ name: 'a' }, { name: 'b' }] }) }; },
      async batch() { throw new Error('enough'); },
    };
    await assert.rejects(buildPrivateRecoveryExport({
      DB, REGISTRY_RECOVERY_EXPORT_KEY: 'k', REGISTRY_RECOVERY_EXPORT_KEY_ID: 'k',
    }), /enough/);
    assert.ok(asked.some((sql) => sql.includes('collector_place_milestones')));
    assert.deepEqual(asked.filter((sql) => joinedSelects(sql) > JOINED_SELECTS), []);
  });

  it('never matches a pattern longer than fifty bytes', () => {
    const over = sources.flatMap(({ name, text }) => [...text.matchAll(/\b(?:GLOB|LIKE)\s+'((?:[^']|'')*)'/g)]
      .filter(([, pattern]) => Buffer.byteLength(pattern) > PATTERN_BYTES).map(() => name));
    assert.deepEqual(over, []);
  });

  it('never gives each id of a list a parameter of its own', () => {
    // One JSON list and json_each hold any number of ids; a hundred parameters are the end.
    const listed = sources.filter(({ text }) => /\.map\(\((?:_|\w+), \w+\) => `\?\$\{/.test(text)).map(({ name }) => name).sort();
    // These lists end by themselves: a page of orders or sales, the ways to pay, a fixed set of states.
    assert.deepEqual(listed, [
      'api/_lib/artistSales.js', 'api/admin/invoices.js', 'api/admin/invoices/[id].js',
      'api/orders/list.js', 'api/originals.js',
    ]);
  });
});
