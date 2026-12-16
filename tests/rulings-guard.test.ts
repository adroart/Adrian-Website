/**
 * Guards for Adrian's rulings (todo/plans/rulings.md). Each check here fails
 * when code or a plan drifts back to text he has already overruled.
 *
 * - G7, W6: the person is a caretaker and what they place is a dream. No
 *   keeper, steward, holder, "collector practice", "Founding Light" or
 *   "intention" in what a visitor or caretaker reads on version 2 or the
 *   collector pages. Code identifiers, API fields and admin screens keep
 *   their names; only visible text is checked.
 * - G2, G4: the glow is fed only by the caretaker's own acts. Letters are
 *   written by the registry and never brighten the light.
 * - G6: the studio light on the v2 globe is the dim ember of unregistered works.
 * - G18: no approval step before a dream shows.
 * - Every test the register names as enforcing a ruling exists.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, it } from 'node:test';

import { feedingActs, feedingGlow, GRID_BASE_GLOW, GRID_EMBER_GLOW } from '../utils/resonantGrid.ts';
import { composeLights } from '../components/v2/foundation/globe/lights.ts';

const root = new URL('..', import.meta.url).pathname;

const RETIRED = /\b(keepers?|stewards?|stewardship|holders?|collector practice|founding lights?|intentions?)\b/i;

/*
 * Visible text that uses a retired word in a sense the ruling does not
 * cover, or that is locked wording quoted in collector-screen-wording.md.
 * Each entry is an exact phrase; nothing else is allowed.
 */
const ALLOWED_PHRASES = [
  // Adrian's own artist line on the opening, settled in spaces.md section 1. Not the dream.
  'Woven from light, geometry, and intention.',
  // His voice on the spaces door: intention as care in a room, not the dream.
  'The art, the ceremony, the intention.',
  // A walkthrough caption quoting the locked fork (WORDING: "two intentions separated").
  'The fork · two intentions, separated',
];

/* Folders that are admin only, if any appear under the scanned roots. */
const ADMIN_PATH = /(^|\/)admin(\/|$)|Admin[A-Z]?\w*\.tsx?$/;

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...walk(path));
    else if (/\.(tsx?|jsx?)$/.test(name)) out.push(path);
  }
  return out;
}

function stripComments(source: string): string {
  return source
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
}

/** The pieces of a file a person could read: string literals with a space in them, and JSX text. */
function visibleText(source: string): string[] {
  const code = stripComments(source);
  const found: string[] = [];
  // String literals. One word with no space is an identifier, a key or a path, not copy.
  for (const match of code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) {
    const text = (match[1] ?? match[2] ?? match[3] ?? '').replace(/\$\{[^}]*\}/g, ' ');
    if (/\s/.test(text.trim())) found.push(text);
  }
  // JSX text between tags. Code that slips in (generics, arrows) carries code punctuation; skip it.
  for (const match of code.matchAll(/>([^<>{}]+)</g)) {
    const text = match[1];
    if (/[;=()[\]]|=>|\w\.\w/.test(text)) continue;
    if (text.trim()) found.push(text);
  }
  return found;
}

function retiredWordsIn(file: string): string[] {
  const hits: string[] = [];
  for (const text of visibleText(readFileSync(file, 'utf8'))) {
    // Paths and URLs (/api/keeper/...) are addresses, not copy.
    let rest = text.replace(/\S*\/\S*/g, ' ');
    for (const phrase of ALLOWED_PHRASES) rest = rest.split(phrase).join(' ');
    if (RETIRED.test(rest)) hits.push(text.trim().replace(/\s+/g, ' '));
  }
  return hits;
}

describe('rulings guard', () => {
  it('keeps retired words off visible text on version 2 and the collector pages (G7, W6)', () => {
    const files = [
      ...walk(join(root, 'components/v2')),
      ...walk(join(root, 'components/collector')),
    ].filter((file) => !ADMIN_PATH.test(relative(root, file)));
    assert.ok(files.length > 20, 'the scan found the component folders');
    const problems: string[] = [];
    for (const file of files) {
      for (const hit of retiredWordsIn(file)) problems.push(`${relative(root, file)}: ${hit}`);
    }
    assert.deepEqual(problems, [], 'Use "caretaker" for the person and "a dream" for what is placed');
  });

  it('catches a retired word in a string or in JSX text, and lets identifiers through', () => {
    assert.ok(RETIRED.test(visibleText(`const a = 'Register as keeper';`).join('|')));
    assert.ok(RETIRED.test(visibleText(`<p>Private to the current steward</p>`).join('|')));
    assert.ok(RETIRED.test(visibleText(`<p>Your intention</p>`).join('|')));
    assert.equal(visibleText(`const keeper = row.keeper; fetch('/api/keeper/intention');`).filter((t) => RETIRED.test(t)).length, 0);
    assert.equal(visibleText(`// the keeper's own words\nconst x = 1;`).filter((t) => RETIRED.test(t)).length, 0);
  });

  it('feeds the glow only with the caretaker\'s own acts, never letters (G2, G4)', () => {
    assert.equal(feedingActs({ letters: 50 } as never), 0);
    assert.equal(feedingActs({ letters: 50, dreamPlaced: true } as never), 1);
    assert.equal(feedingGlow(feedingActs({ letters: 50 } as never)), GRID_BASE_GLOW);
    // A caretaker who plants and shares a dream already reaches the second step.
    assert.ok(feedingGlow(feedingActs({ dreamPlaced: true, dreamShared: true })) > GRID_BASE_GLOW);
    // The public feed no longer reads the letters table for the glow.
    const atlas = stripComments(readFileSync(join(root, 'functions/api/atlas.js'), 'utf8'));
    const feedRead = atlas.slice(atlas.indexOf('async function readFeedingByIdentity'), atlas.indexOf('export async function buildPublicAtlasState'));
    assert.ok(feedRead.length > 0);
    assert.doesNotMatch(feedRead, /collector_letters|letters/);
    const field = stripComments(readFileSync(join(root, 'functions/api/_lib/collectorField.js'), 'utf8'));
    assert.doesNotMatch(field, /feeding\?\.letters/);
  });

  it('rests the studio on the v2 globe as the dim ember (G6)', () => {
    const { lights } = composeLights([], false, []);
    const studio = lights.find((light) => light.kind === 'studio');
    assert.ok(studio, 'the studio light is drawn');
    assert.equal(studio.glow, GRID_EMBER_GLOW);
    assert.ok(studio.glow > 0, 'the ember stays visible');
  });

  it('has no approval step before a dream shows (G18)', () => {
    const decisions = readFileSync(join(root, 'todo/plans/rebuild/decisions.md'), 'utf8');
    assert.doesNotMatch(decisions, /reviews each dream before/i);
    assert.doesNotMatch(decisions, /(approve|review)s? (each|every) dream before it is (linked|shown|published)/i);
    const r09 = decisions.split('\n').find((line) => line.startsWith('| R09 '));
    assert.ok(r09, 'R09 is present');
    assert.match(r09, /after publication/);
    assert.match(r09, /next request/);
  });

  it('names only test files that exist in the Enforced column of the register', () => {
    const register = readFileSync(join(root, 'todo/plans/rulings.md'), 'utf8');
    const named = new Set<string>();
    for (const line of register.split('\n')) {
      if (!line.startsWith('| ')) continue;
      const cells = line.split('|').map((cell) => cell.trim());
      const enforced = cells[cells.length - 2] ?? '';
      for (const match of enforced.matchAll(/tests\/[\w./-]+\.(?:test|spec)\.(?:ts|tsx|mjs)/g)) named.add(match[0]);
    }
    assert.ok(named.size > 3, 'the register names its tests');
    const missing = [...named].filter((path) => !existsSync(join(root, path)));
    assert.deepEqual(missing, []);
  });
});
