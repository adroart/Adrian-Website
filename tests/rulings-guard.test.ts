/**
 * Guards for Adrian's rulings (canon/rulings.md). Each check here fails
 * when code or a plan drifts back to text he has already overruled.
 *
 * - G64, W6: the person is a keeper and what they place is a dream. No
 *   caretaker, steward, holder, "collector practice", "Founding Light" or
 *   "intention" in what a visitor or keeper reads on version 2 or the
 *   collector pages. Code identifiers, API fields and admin screens keep
 *   their names; only visible text is checked.
 * - G2, G4: the glow is fed only by the caretaker's own acts. Letters are
 *   written by the registry and never brighten the light.
 * - G6: the studio light on the v2 globe is the dim ember of unregistered works.
 * - G18: no approval step before a dream shows.
 * - Every test the register names as enforcing a ruling exists.
 * - W14: the work is never bronze in the catalogue, the stories or the
 *   DESIGN.md description. The palette token `bronze` is a colour name and stays.
 * - H8: canon/ is the one home of the why, the rulings and the system. Every
 *   file there carries the header, only canon/ may say "status: ruled", the
 *   old addresses keep a note pointing at the new ones, archived files name
 *   what replaced them, and the links in canon/ resolve.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { describe, it } from 'node:test';

import { feedingActs, feedingGlow, GRID_BASE_GLOW, GRID_EMBER_GLOW } from '../utils/resonantGrid.ts';
import { composeLights } from '../components/v2/foundation/globe/lights.ts';

const root = new URL('..', import.meta.url).pathname;

const RETIRED = /\b(caretakers?|caretakership|stewards?|stewardship|holders?|collector practice|founding lights?|intentions?)\b/i;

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
    // Class names (v2-caretaker-action) are identifiers too.
    let rest = text.replace(/\S*\/\S*/g, ' ').replace(/\bv2-[\w-]+/g, ' ');
    for (const phrase of ALLOWED_PHRASES) rest = rest.split(phrase).join(' ');
    if (RETIRED.test(rest)) hits.push(text.trim().replace(/\s+/g, ' '));
  }
  return hits;
}

describe('rulings guard', () => {
  it('keeps retired words off visible text on version 2 and the collector pages (G64, W6)', () => {
    const files = [
      ...walk(join(root, 'components/v2')),
      ...walk(join(root, 'components/collector')),
    ].filter((file) => !ADMIN_PATH.test(relative(root, file)));
    assert.ok(files.length > 20, 'the scan found the component folders');
    const problems: string[] = [];
    for (const file of files) {
      for (const hit of retiredWordsIn(file)) problems.push(`${relative(root, file)}: ${hit}`);
    }
    assert.deepEqual(problems, [], 'Use "keeper" for the person and "a dream" for what is placed');
  });

  it('catches a retired word in a string or in JSX text, and lets identifiers through', () => {
    assert.ok(RETIRED.test(visibleText(`const a = 'Register as caretaker';`).join('|')));
    assert.ok(RETIRED.test(visibleText(`<p>Private to the current steward</p>`).join('|')));
    assert.ok(RETIRED.test(visibleText(`<p>Your intention</p>`).join('|')));
    assert.equal(visibleText(`const caretaker = row.caretaker; fetch('/api/caretaker/intention');`).filter((t) => RETIRED.test(t)).length, 0);
    assert.equal(visibleText(`// the caretaker's own words\nconst x = 1;`).filter((t) => RETIRED.test(t)).length, 0);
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
    const r09 = decisions.split('\n').find((line) => line.startsWith('| RV09 '));
    assert.ok(r09, 'RV09 is present');
    assert.match(r09, /after publication/);
    assert.match(r09, /next request/);
  });

  it('names only test files that exist in the Enforced column of the register', () => {
    const register = readFileSync(join(root, 'canon/rulings.md'), 'utf8');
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

const HEADER_KEYS = ['layer', 'status', 'date', 'owner', 'sites', 'supersedes', 'superseded_by'];
const LAYERS = new Set(['why', 'rulings', 'system', 'plan', 'content', 'build', 'archive']);
const STATUSES = new Set(['ruled', 'living', 'superseded']);

function markdownUnder(dir: string): string[] {
  const out: string[] = [];
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...markdownUnder(path));
    else if (name.endsWith('.md')) out.push(path);
  }
  return out;
}

/** The front matter of a document as a map, or null when it has none. */
function headerOf(file: string): Record<string, string> | null {
  const text = readFileSync(file, 'utf8');
  const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!match) return null;
  const fields: Record<string, string> = {};
  for (const line of match[1].split('\n')) {
    const pair = /^(\w+):\s*(.*?)\s*(#.*)?$/.exec(line);
    if (pair) fields[pair[1]] = pair[2];
  }
  return fields;
}

/* Old addresses that now hold a one line note pointing at the new home. */
const MOVED: Record<string, string> = {
  'todo/plans/rulings.md': 'canon/rulings.md',
  'todo/plans/rebuild/framework/totality.md': 'canon/why/totality.md',
  'todo/plans/rebuild/framework/grid-system-source.md': 'canon/system/grid.md',
  'todo/plans/living-legacy.md': 'todo/plans/archive/living-legacy.md',
  'todo/plans/photography.md': 'todo/plans/archive/photography.md',
  'todo/plans/clerk-production-launch.md': 'todo/plans/archive/clerk-production-launch.md',
  'docs/auth-clerk-vs-alternatives.md': 'todo/plans/archive/auth-clerk-vs-alternatives.md',
  'docs/IMAGE-WORKFLOW-PLAN.md': 'todo/plans/archive/IMAGE-WORKFLOW-PLAN.md',
  'docs/phase-2-mandala-split.md': 'todo/plans/archive/phase-2-mandala-split.md',
  'docs/claude-tasks-archive-2026-05.md': 'todo/plans/archive/claude-tasks-archive-2026-05.md',
};

describe('The canon (H8)', () => {
  const canonFiles = markdownUnder(join(root, 'canon'));

  it('gives every file in canon/ the header, with an allowed layer and status', () => {
    assert.ok(canonFiles.length >= 10, 'the canon holds its files');
    const problems: string[] = [];
    for (const file of canonFiles) {
      const header = headerOf(file);
      const name = relative(root, file);
      if (!header) { problems.push(`${name}: no header`); continue; }
      for (const key of HEADER_KEYS) if (!header[key]) problems.push(`${name}: no ${key}`);
      if (!LAYERS.has(header.layer)) problems.push(`${name}: layer ${header.layer}`);
      if (!STATUSES.has(header.status)) problems.push(`${name}: status ${header.status}`);
      if (header.owner !== 'Adrian') problems.push(`${name}: owner ${header.owner}`);
    }
    assert.deepEqual(problems, []);
    assert.equal(headerOf(join(root, 'canon/rulings.md'))?.status, 'ruled');
  });

  it('lets no document outside canon/ claim to be ruled', () => {
    const outside = [
      ...markdownUnder(join(root, 'todo')),
      ...markdownUnder(join(root, 'docs')),
      ...markdownUnder(join(root, 'content')),
      ...readdirSync(root).filter((name) => name.endsWith('.md')).map((name) => join(root, name)),
    ];
    const claims = outside.filter((file) => headerOf(file)?.status === 'ruled').map((file) => relative(root, file));
    assert.deepEqual(claims, []);
  });

  it('keeps the locked collector wording free of a header', () => {
    assert.equal(headerOf(join(root, 'todo/plans/collector-screen-wording.md')), null);
  });

  it('leaves a note at every old address that points at the new one', () => {
    for (const [old, now] of Object.entries(MOVED)) {
      assert.ok(existsSync(join(root, now)), `${now} exists`);
      const note = readFileSync(join(root, old), 'utf8');
      assert.match(note, /^Moved to /, old);
      assert.ok(note.includes(now), `${old} names ${now}`);
      assert.ok(note.trim().split('\n').length === 1, `${old} is one line`);
    }
  });

  it('marks every archived file superseded, naming a replacement that exists', () => {
    for (const now of Object.values(MOVED).filter((path) => path.startsWith('todo/plans/archive/'))) {
      const header = headerOf(join(root, now));
      assert.equal(header?.status, 'superseded', now);
      assert.ok(header?.superseded_by && existsSync(join(root, header.superseded_by)), `${now} names what replaced it`);
    }
  });

  it('resolves every relative link in canon/', () => {
    const broken: string[] = [];
    for (const file of canonFiles) {
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(/\]\(([^)\s]+)\)/g)) {
        const target = match[1].split('#')[0];
        if (!target || /^[a-z]+:/i.test(target)) continue;
        if (!existsSync(join(dirname(file), decodeURIComponent(target)))) broken.push(`${relative(root, file)} -> ${match[1]}`);
      }
    }
    assert.deepEqual(broken, []);
  });
});

describe('Never bronze (W14)', () => {
  it('never calls the work bronze in the catalogue, the stories or the design description', () => {
    const hits: string[] = [];
    const walkAll = (d: string): string[] => readdirSync(d).flatMap((name) => {
      const path = join(d, name);
      return statSync(path).isDirectory() ? walkAll(path) : /\.(tsx?|json|md)$/.test(name) ? [path] : [];
    });
    for (const dir of ['data', 'content']) {
      for (const file of walkAll(join(root, dir))) {
        if (/\bbronze\b/i.test(readFileSync(file, 'utf8'))) hits.push(relative(root, file));
      }
    }
    assert.deepEqual(hits, []);
    const design = readFileSync(join(root, 'DESIGN.md'), 'utf8');
    const description = design.slice(design.indexOf('description:'), design.indexOf('colors:'));
    assert.ok(description.length > 0);
    assert.doesNotMatch(description, /bronze/i);
    assert.doesNotMatch(design, /wood, (stone, )?bronze/i);
  });
});
