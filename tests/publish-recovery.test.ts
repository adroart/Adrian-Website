import assert from 'node:assert/strict';
import test from 'node:test';
import { isMissingPageFile, recoverFromPublish, type RecoveryTools } from '../utils/publishRecovery';

const missing = new TypeError('Failed to fetch dynamically imported module: https://example.com/assets/Home-abc.js');

function tab(over: Partial<RecoveryTools> = {}) {
  let saved: string | null = null;
  const seen = { clock: 1_000_000, log: [] as string[] };
  const tools: RecoveryTools = {
    now: () => seen.clock,
    read: () => saved,
    write: value => { saved = value; },
    wait: async ms => { if (ms === 4_000) return new Promise(resolve => setTimeout(resolve, 50)); seen.log.push(`wait ${ms}`); },
    loadedFiles: () => ['https://example.com/assets/Home-abc.js', 'https://example.com/assets/Home-abc.js', 'https://example.com/api/me', 'https://example.com/photo.jpg'],
    refresh: async url => { seen.log.push(`refresh ${url}`); },
    reload: () => { seen.log.push('reload'); },
    ...over,
  };
  return { tools, seen };
}

test('each browser\'s wording for a missing page file is recognised, other faults are not', () => {
  for (const words of ['Failed to fetch dynamically imported module: x', 'error loading dynamically imported module: x', 'Importing a module script failed.', "'text/html' is not a valid JavaScript MIME type.", 'Unable to preload CSS for /assets/a.css'])
    assert.equal(isMissingPageFile(new TypeError(words)), true, words);
  for (const other of [new Error('Cannot read properties of undefined'), new Error('Failed to fetch'), null]) assert.equal(isMissingPageFile(other), false);
});

test('page files are fetched fresh, once each, before the reload', async () => {
  const { tools, seen } = tab();
  assert.equal(await recoverFromPublish(missing, tools), true);
  assert.deepEqual(seen.log, ['wait 0', 'refresh https://example.com/assets/Home-abc.js', 'reload']);
});

test('it reloads twice, then leaves the error screen up, and may try again a minute later', async () => {
  const { tools, seen } = tab();
  assert.equal(await recoverFromPublish(missing, tools), true);
  assert.equal(await recoverFromPublish(missing, tools), true);
  assert.ok(seen.log.includes('wait 3000'));
  assert.equal(await recoverFromPublish(missing, tools), false);
  assert.equal(seen.log.filter(entry => entry === 'reload').length, 2);
  seen.clock += 60_000;
  assert.equal(await recoverFromPublish(missing, tools), true);
});

test('a real fault in the page never reloads it', async () => {
  const { tools, seen } = tab();
  assert.equal(await recoverFromPublish(new Error('Cannot read properties of undefined'), tools), false);
  assert.deepEqual(seen.log, []);
});

test('a tab that cannot remember its reloads does not reload', async () => {
  for (const over of [{ write: () => { throw new Error('blocked'); } }, { write: () => {} }]) {
    const { tools, seen } = tab(over);
    assert.equal(await recoverFromPublish(missing, tools), false);
    assert.ok(!seen.log.includes('reload'));
  }
});

test('a download that fails or hangs does not stop the reload', async () => {
  for (const refresh of [async () => { throw new Error('offline'); }, () => new Promise(() => {})]) {
    const { tools, seen } = tab({ refresh });
    assert.equal(await recoverFromPublish(missing, tools), true);
    assert.equal(seen.log.at(-1), 'reload');
  }
});
