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
const own = privateFile ? json(privateFile) : null;
const day = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const used = new Set();
for (const journey of [...book.journeys, ...(own?.journeys ?? [])]) for (const step of journey.steps) {
  if (used.has(step.id)) throw new Error(`two steps are called ${step.id}`);
  used.add(step.id);
  if (!step.screen) continue;
  const taken = walk.journeys[journey.id];
  if (!taken) throw new Error(`nobody walked ${journey.id}`);
  journey.walked = day(taken.walked);
  const seen = taken.steps.find((one) => one.id === step.id);
  if (!seen) throw new Error(`the walk took no screen for ${step.id}`);
  const missing = Object.keys(step.marks).filter((name) => !seen.marks.some((mark) => mark.text === name));
  if (missing.length) throw new Error(`${step.id}: the walk never marked ${missing.join(', ')}`);
  step.screen = `${step.id}.jpg`;
  step.marks = Object.entries(step.marks).map(([name, text]) => ({ ...seen.marks.find((mark) => mark.text === name), text }));
}

const font = (family, weight, file) => `@font-face{font-family:${family};font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${readFileSync(path.join(REPO, 'node_modules/@fontsource', file)).toString('base64')}) format("woff2")}`;
const css = [font('Jost', 300, 'jost/files/jost-latin-300-normal.woff2'), font('Jost', 400, 'jost/files/jost-latin-400-normal.woff2'),
  font('Lora', 400, 'lora/files/lora-latin-400-normal.woff2'), here('page.css')].join('\n');

function page(folder, journeys, { title, search, bar, data, script }) {
  const dir = path.join(out, folder);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const pictures = new Set(journeys.flatMap((one) => [one.picture, ...one.steps.map((step) => step.screen)]).filter(Boolean));
  for (const file of pictures) copyFileSync(path.join(shots, file), path.join(dir, file));
  writeFileSync(path.join(dir, 'index.html'), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="claude:search" content="${search}">
<style>${css}</style></head>
<body><div class="wrap"><header class="bar"><b>${book.name}</b>${bar}</header><main id="main"></main></div>
<script type="application/json" id="data">${JSON.stringify({ ...data, journeys }).replaceAll('<', '\\u003c')}</script>
<script>${here('walk.js')}\n${here(script)}</script></body></html>
`);
}

const shown = ({ parts, ...step }) => step; // what a step touches is the private map's business
page('clean', book.journeys.map(({ walked, ...one }) => ({ ...one, steps: one.steps.map(shown) })), {
  title: 'Step by step', search: 'Step by step: what you can do on Adrian Rasmussen\'s site, and how', script: 'clean.js',
  bar: '<nav aria-label="Step by step"><a href="#all">Every path</a></nav>', data: {},
});
if (own) {
  const { steps, journeys, ...rest } = own;
  page('private', [...book.journeys, ...journeys].map((one) => ({ ...one, steps: one.steps.map((step) => ({ ...step, ...steps[step.id] })) })), {
    title: 'The site playbook', search: 'Private: every path through the art site, step by step, with a map of how it connects', script: 'private.js',
    bar: `<nav aria-label="Playbook"><a href="#people">Every path</a><a href="#map">The map</a><a href="#why">What it is for</a>${own.others ? `<a href="${own.others}" target="_blank" rel="noopener">All your playbooks</a>` : ''}</nav>`,
    data: rest,
  });
}
