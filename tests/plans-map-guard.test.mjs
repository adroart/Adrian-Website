// Guard for todo/plans/README.md, the map of every plan.
//
// Adrian's ruling on the globe's lights was lost because later build plans
// said the opposite and the code followed them. tests/rulings-guard.test.ts
// guards the rulings in code. This one guards the plans:
//   1. Every plan has a row in the map, so none can be buried.
//   2. Every file the map names exists.
//   3. A rule he replaced does not come back into a plan as a live rule.
//   4. CLAUDE.md sends every session to the rulings and the map first.
//
// Run alone: node --test tests/plans-map-guard.test.mjs
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const page = read('todo/plans/README.md');
const PLAN_FOLDERS = ['todo/plans', 'todo/plans/taxonomy', 'todo/plans/rebuild/framework'];
const plans = PLAN_FOLDERS.flatMap((folder) =>
  fs.readdirSync(path.join(ROOT, folder)).filter((f) => f.endsWith('.md')).map((f) => `${folder}/${f}`))
  .filter((f) => f !== 'todo/plans/README.md');

// Add a line here when Adrian replaces a rule.
const RETIRED = [
  { was: /\bequal(?:[ -]resting)?[ -]brightness/i, now: "a light's glow is how much its caretaker feeds it" },
];
// A line may name a retired rule only when it says the rule is retired.
const SAYS_RETIRED = /superseded|previously|retired|replaced|got lost|corrected|→/i;

describe('the map of plans', () => {
  it('lists every plan', () => {
    // A one-line "Moved to" note left at an old address is not a plan.
    const missing = plans.filter((f) => !/^Moved to /.test(read(f).trim()) && !page.includes(`\`${f}\``));
    assert.deepEqual(missing, [], 'Add a row for each in todo/plans/README.md');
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
    for (const file of ['canon/rulings.md', 'todo/plans/README.md']) {
      assert.ok(guide.includes(file), file);
      assert.ok(guide.indexOf(file) < guide.indexOf('## What this is'), file);
    }
  });
});
