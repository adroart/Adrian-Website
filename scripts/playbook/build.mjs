#!/usr/bin/env node
/**
 * Makes the playbook's two pages, kept apart on purpose:
 *
 *   node scripts/playbook/build.mjs --shots <walk output> --out <folder> [--private <file>]
 *
 *   <out>/clean     for visitors: playbook.json and the screens, nothing else
 *   <out>/private   for Adrian: the same, joined with a private file that is
 *                   never kept in this public repository
 */
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../..');
const arg = (name) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? path.resolve(process.argv[i + 1]) : null; };
const [shots, out, privateFile] = [arg('shots'), arg('out'), arg('private')];
if (!shots || !out) throw new Error('needs --shots and --out');
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const here = (file) => readFileSync(path.join(HERE, file), 'utf8');

const walk = json(path.join(shots, 'steps.json'));
const book = json(path.join(HERE, 'playbook.json'));
for (const step of book.journeys[0].steps) {
  if (!step.screen) continue;
  const seen = walk.steps.find((one) => one.id === step.id);
  if (!seen) throw new Error(`the walk took no screen for ${step.id}`);
  const missing = Object.keys(step.marks).filter((name) => !seen.marks.some((mark) => mark.text === name));
  if (missing.length) throw new Error(`${step.id}: the walk never marked ${missing.join(', ')}`);
  step.screen = `${step.id}.jpg`;
  step.marks = Object.entries(step.marks).map(([name, text]) => ({ ...seen.marks.find((mark) => mark.text === name), text }));
}

const font = (family, weight, file) => `@font-face{font-family:${family};font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${readFileSync(path.join(REPO, 'node_modules/@fontsource', file)).toString('base64')}) format("woff2")}`;
const css = [font('Jost', 300, 'jost/files/jost-latin-300-normal.woff2'), font('Jost', 400, 'jost/files/jost-latin-400-normal.woff2'),
  font('Lora', 400, 'lora/files/lora-latin-400-normal.woff2'), here('page.css')].join('\n');

function page(folder, { title, search, bar, data, script }) {
  const dir = path.join(out, folder);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const step of book.journeys[0].steps) if (step.screen) copyFileSync(path.join(shots, step.screen), path.join(dir, step.screen));
  copyFileSync(path.join(shots, 'piece.jpg'), path.join(dir, 'piece.jpg'));
  writeFileSync(path.join(dir, 'index.html'), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="claude:search" content="${search}">
<style>${css}</style></head>
<body><div class="wrap"><header class="bar"><b>${book.name}</b>${bar}</header><main id="main"></main></div>
<script type="application/json" id="data">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>
<script>${here('walk.js')}\n${here(script)}</script></body></html>
`);
}

const shown = ({ parts, ...step }) => step; // what a step touches is the private map's business
page('clean', {
  title: 'Claim your piece', search: 'Step by step: how to claim a piece by Adrian Rasmussen', bar: '', script: 'clean.js',
  data: { journeys: book.journeys.map((one) => ({ ...one, steps: one.steps.map(shown) })) },
});
if (privateFile) {
  const { steps, ...own } = json(privateFile);
  const walked = new Date(`${walk.walked}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  page('private', {
    title: 'The site playbook', search: 'Private: every path through the art site, step by step, with a map of how it connects', script: 'private.js',
    bar: '<nav aria-label="Playbook"><a href="#walk">Walk a path</a><a href="#people">People</a><a href="#map">The map</a><a href="#why">What it is for</a></nav>',
    data: { ...own, walked, journeys: book.journeys.map((one) => ({ ...one, steps: one.steps.map((step) => ({ ...step, ...steps[step.id] })) })) },
  });
}
