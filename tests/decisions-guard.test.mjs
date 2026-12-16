// Guard for DECISIONS.md, the front page of what Adrian has decided.
//
// His ruling on the globe's lights was lost because later build plans said the
// opposite and the code followed the plans. This test keeps that from
// happening quietly:
//   1. Every plan has a row in DECISIONS.md, so none can be buried.
//   2. Every file DECISIONS.md names exists.
//   3. A rule he replaced does not come back into a plan as a live rule.
//   4. CLAUDE.md sends every session to DECISIONS.md.
//
// Run alone: node --test tests/decisions-guard.test.mjs
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const page = read('DECISIONS.md');
const PLAN_FOLDERS = ['todo/plans', 'todo/plans/rebuild/framework'];
const plans = PLAN_FOLDERS.flatMap((folder) =>
  fs.readdirSync(path.join(ROOT, folder)).filter((f) => f.endsWith('.md')).map((f) => `${folder}/${f}`));

// Add a line here when Adrian replaces a rule.
const RETIRED = [
  { was: /\bequal(?:[ -]resting)?[ -]brightness/i, now: "a light's glow is how much its caretaker feeds it" },
];
// A line may name a retired rule only when it says the rule is retired.
const SAYS_RETIRED = /superseded|previously|retired|replaced|got lost|corrected|→/i;

describe('DECISIONS.md', () => {
  it('lists every plan', () => {
    const missing = plans.filter((f) => !page.includes(`\`${f}\``));
    assert.deepEqual(missing, [], 'Add a row for each in "Where every document lives"');
  });

  it('names only files that exist', () => {
    const named = [...page.matchAll(/`((?:todo|docs|tests)\/[^`]+)`/g)].map((m) => m[1]);
    assert.ok(named.length > 20);
    assert.deepEqual(named.filter((f) => !fs.existsSync(path.join(ROOT, f))), []);
  });

  it('keeps retired rules out of the plans', () => {
    const found = [];
    for (const file of plans) {
      read(file).replace(/\n(?=\S)(?![#>|\-*\d])/g, ' ').split('\n').forEach((line) => {
        for (const rule of RETIRED) {
          if (rule.was.test(line) && !SAYS_RETIRED.test(line)) found.push(`${file}: ${line.slice(0, 100)} (now: ${rule.now})`);
        }
      });
    }
    assert.deepEqual(found, []);
  });

  it('is the first thing CLAUDE.md points to', () => {
    const guide = read('CLAUDE.md');
    assert.ok(guide.includes('DECISIONS.md'));
    assert.ok(guide.indexOf('DECISIONS.md') < guide.indexOf('## What this is'));
  });
});
