/**
 * The connections check: what relies on what, and which links are broken.
 * How names work and how a project joins: README.md beside this file.
 *
 * It reads names a project already has, hands them to MNSTRY's Atelier as a
 * temporary graph, and reports. It writes nothing in the project.
 *
 *   node tools/connections/check.mjs                      the whole project
 *   node tools/connections/check.mjs --on art:ruling:D19  what relies on one thing
 *   node tools/connections/check.mjs --since origin/v2    what a change touches
 *   node tools/connections/check.mjs --with ../other      links into a neighbour too
 *   node tools/connections/check.mjs --json               the same reading as data, for drawing a map
 *   --advise  never fails, for a check that only warns
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, globSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { buildGraph, resolveProjectConfig } from '@mnstry/atelier';
import { parseFrontmatterYaml } from '@mnstry/atelier/graph';

const NAME = /^[a-z0-9][a-z0-9-]*(:[A-Za-z0-9][A-Za-z0-9._/[\]-]*)+$/;
const projectOf = (name) => name.split(':')[0];
const digest = (text) => createHash('sha256').update(text).digest('hex');
const list = (value) => (value == null || value === '' ? [] : [].concat(value));
const cells = (line) => line.split(/(?<!\\)\|/).slice(1, -1).map((cell) => cell.trim());

/** Everything one project names, and every link it states. */
export function readProject(root) {
  const config = JSON.parse(readFileSync(join(root, 'connections.json'), 'utf8'));
  const { project, neighbours = [], pages = [], series = [], registers = [], citations = [] } = config;
  const things = new Map();
  const problems = [];
  const warnings = [];
  const add = (thing) => {
    if (!NAME.test(thing.name) || projectOf(thing.name) !== project) problems.push(`${thing.path}: "${thing.name}" is not a ${project}: name`);
    else if (things.has(thing.name)) problems.push(`${thing.name} is named twice: ${things.get(thing.name).path} and ${thing.path}`);
    else things.set(thing.name, { dependsOn: [], supersedes: [], status: 'active', ...thing });
  };
  const files = (patterns, ignore = []) => [...new Set(patterns.flatMap((pattern) => globSync(pattern, { cwd: root })))]
    .map((path) => path.replaceAll('\\', '/'))
    .filter((path) => !path.includes('node_modules/') && !ignore.some((part) => path.startsWith(part)) && statSync(join(root, path)).isFile()).sort();
  const text = (path) => readFileSync(join(root, path), 'utf8');

  // Pages that carry a kg: header.
  for (const path of files(pages)) {
    const body = text(path);
    const header = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(body)?.[1];
    if (!header || !/^kg:/m.test(header)) continue;
    const { title, kg } = parseFrontmatterYaml(header);
    add({ name: String(kg.id), title: title ?? path, path, status: kg.status, digest: digest(body),
      dependsOn: list(kg.relations?.depends_on), supersedes: list(kg.relations?.supersedes) });
  }

  // Sets of files that already say what they are, such as the 64 cards.
  for (const { files: patterns, kind, key, title } of series) {
    const found = files(patterns);
    if (!found.length) problems.push(`No files match ${patterns.join(', ')}`);
    for (const path of found) {
      const body = text(path);
      const header = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(body)?.[1] ?? '';
      const field = (name) => new RegExp(`^${name}:[ \\t]*(.+?)[ \\t]*\\r?$`, 'm').exec(header)?.[1].replace(/^(["'])(.*)\1$/, '$2');
      if (!field(key)) { problems.push(`${path}: no "${key}", so it has no name`); continue; }
      add({ name: `${project}:${kind}:${field(key)}`, title: field(title) ?? path, path, digest: digest(body) });
    }
  }

  // Tables whose rows are things: decisions, or the parts of a system.
  const numbered = [];
  for (const { file, kind, key = 'id', dependsOn, home, overruled } of registers) {
    let head = null;
    const rows = [];
    for (const line of text(file).split('\n')) {
      if (!line.startsWith('|')) { head = null; continue; }
      const row = cells(line);
      if (!head) { head = row.map((cell) => cell.toLowerCase()); continue; }
      const id = row[head.indexOf(key.toLowerCase())]?.replaceAll('`', '');
      if (!id || /^:?-+:?$/.test(id)) continue;
      const columns = head;
      const cell = (column) => row[columns.indexOf(column.toLowerCase())] ?? '';
      rows.push({ id, line, cell, columns, title: row.find((value) => value.replaceAll('`', '') !== id) ?? id });
    }
    if (!rows.length) problems.push(`${file}: no table with a "${key}" column`);
    for (const { id, line, cell, columns, title } of rows) {
      const by = overruled && new RegExp(overruled).exec(line)?.[1];
      add({ name: `${project}:${kind}:${id}`, title: title.slice(0, 110), path: file, digest: digest(line), row: Object.fromEntries(columns.map((column) => [column, cell(column)])), status: by ? 'archived' : 'active', overruledBy: by && `${project}:${kind}:${by}`,
        dependsOn: list(dependsOn).flatMap((column) => [...cell(column).matchAll(/`([^`]+)`/g)].map((match) => match[1])) });
      if (home) for (const [, path] of cell(home).matchAll(/`([^`]+)`/g)) {
        if (!existsSync(join(root, path))) problems.push(`${project}:${kind}:${id}: its home ${path} does not exist`);
      }
    }
    if (rows.every(({ id }) => /^[A-Z]+[1-9]\d*$/.test(id))) numbered.push({ file, kind, rows });
  }

  // Files that cite a numbered row by its short number, such as G58.
  for (const { file, kind, rows } of numbered) {
    const letters = [...new Set(rows.map(({ id }) => id.replace(/\d+$/, '')))].sort((a, b) => b.length - a.length).join('|');
    const short = `(?:${letters})[1-9]\\d?`;
    const cite = new RegExp(`(?<![\\w#/.:-])${short}(?![\\w-])`, 'g');
    const define = new RegExp(`^(?:#{2,6}\\s+|\\|\\s*|[-*]\\s+(?=\\*\\*)|\\d+\\.\\s+(?=\\*\\*)|(?=\\*\\*))\\**(${short})\\**(?:\\s*(?:\\||·)|\\s+[A-Z\`])`);
    const ids = new Set(rows.map(({ id }) => id));
    for (const { files: patterns, ignore } of citations) for (const path of files(patterns, ignore)) {
      if (path === file) continue;
      const body = text(path);
      const lines = body.split('\n');
      const reused = path.endsWith('.md') ? lines.map((line) => define.exec(line)?.[1]).filter(Boolean) : [];
      if (reused.length) {
        warnings.push(`${path} gives its own meaning to numbers that belong to ${file}: ${[...new Set(reused)].join(', ')}`);
        continue;
      }
      const cited = [...new Set(body.match(cite) ?? [])];
      if (!cited.length) continue;
      const name = `${project}:file:${path}`;
      if (!things.has(name)) add({ name, title: path, path, digest: digest(body), citesOnly: true });
      const thing = things.get(name);
      for (const id of cited) {
        if (ids.has(id)) thing?.dependsOn.push(`${project}:${kind}:${id}`);
        else warnings.push(`${path} cites ${id}, which is not in ${file}`);
      }
    }
    for (const thing of things.values()) if (thing.overruledBy) {
      const id = thing.name.split(':').at(-1);
      const next = thing.overruledBy.split(':').at(-1);
      for (const user of things.values()) {
        if (!user.citesOnly || !user.dependsOn.includes(thing.name)) continue;
        const stale = text(user.path).split('\n').some((line) => new RegExp(`(?<![\\w-])${id}(?![\\w-])`).test(line) && !new RegExp(`(?<![\\w-])${next}(?![\\w-])`).test(line));
        if (stale) warnings.push(`${user.path} still relies on ${id}, which ${next} replaced`);
      }
    }
  }
  return { project, neighbours, things, problems, warnings };
}

/** Atelier's own checks over one or more projects read together. */
export function connect(projects) {
  const things = new Map(projects.flatMap(({ things: own }) => [...own]));
  const present = new Set(projects.map(({ project }) => project));
  const allowed = new Set(projects.flatMap(({ neighbours }) => neighbours));
  const outside = new Map();
  for (const thing of things.values()) for (const name of [...thing.dependsOn, ...thing.supersedes]) {
    if (NAME.test(name) && !present.has(projectOf(name)) && allowed.has(projectOf(name))) outside.set(name, [...(outside.get(name) ?? []), thing.name]);
  }
  const workspace = mkdtempSync(join(tmpdir(), 'connections-'));
  try {
    const content = join(workspace, 'content');
    mkdirSync(content);
    const nodes = [...things.values(), ...[...outside.keys()].map((name) => ({ name, title: name, status: 'active', dependsOn: [], supersedes: [] }))];
    nodes.forEach(({ name, title, status, dependsOn, supersedes }, index) => {
      const relations = [['depends_on', dependsOn], ['supersedes', supersedes]].filter(([, names]) => names.length)
        .map(([key, names]) => `    ${key}: ${JSON.stringify([...new Set(names)])}\n`).join('');
      writeFileSync(join(content, `${index}.md`), `---\ntitle: ${JSON.stringify(title)}\nkg:\n  id: ${JSON.stringify(name)}\n  audience: private\n  type: document\n  status: ${status}\n${relations && `  relations:\n${relations}`}---\n`);
    });
    const config = join(workspace, 'atelier.project.json');
    writeFileSync(config, JSON.stringify({ schema: 'mnstry.atelier-project-config@v1', name: 'connections', roots: { workspace: '.', repoOps: '.' }, repos: [{ name: 'content', path: 'content', readBoundary: 'private' }] }));
    const graph = buildGraph(resolveProjectConfig({ cwd: workspace, argv: [`--project=${config}`] }));
    const problems = graph.errors.map((error) => String(error.message ?? error).replace(/content\/(\d+)\.md/, (_, index) => nodes[index].path ?? nodes[index].name));
    const reliedOnBy = new Map();
    for (const { source, target, type } of graph.edges) {
      if (type === 'depends_on') reliedOnBy.set(target, [...(reliedOnBy.get(target) ?? []), source]);
    }
    return { things, outside, problems, reliedOnBy, links: graph.edges.length };
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
}

/** What changed between two readings, and what relies on each changed thing. */
export function compare(before, after) {
  const changes = [];
  for (const name of new Set([...before.things.keys(), ...after.things.keys()])) {
    const was = before.things.get(name);
    const now = after.things.get(name);
    if ((now ?? was).citesOnly || was?.digest === now?.digest) continue;
    const users = [...new Set([...(before.reliedOnBy.get(name) ?? []), ...(after.reliedOnBy.get(name) ?? [])])].sort();
    changes.push({ name, title: (now ?? was).title, kind: !was ? 'new' : now ? 'changed' : 'removed', users });
  }
  return changes;
}

function readRevision(root, revision) {
  const copy = mkdtempSync(join(tmpdir(), 'connections-before-'));
  try {
    const base = execFileSync('git', ['merge-base', revision, 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
    const tracked = execFileSync('git', ['ls-tree', '--name-only', base, 'connections.json'], { cwd: root, encoding: 'utf8' });
    if (!tracked.trim()) return null;
    const archive = join(copy, 'before.tar');
    // Text only: pictures and films name nothing.
    const kinds = ['md', 'json', 'ts', 'tsx', 'js', 'mjs', 'py'].map((kind) => `:(glob)**/*.${kind}`);
    const present = kinds.filter((kind) => execFileSync('git', ['ls-files', kind], { cwd: root, encoding: 'utf8' }).trim());
    execFileSync('git', ['archive', '--format=tar', '-o', archive, base, ...present], { cwd: root });
    execFileSync('tar', ['-xf', archive, '-C', copy]);
    return connect([readProject(copy)]);
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
}

function main() {
  const { values } = parseArgs({ options: { root: { type: 'string', default: '.' }, on: { type: 'string' }, since: { type: 'string' }, with: { type: 'string', multiple: true, default: [] }, json: { type: 'boolean', default: false }, advise: { type: 'boolean', default: false } } });
  const root = resolve(values.root);
  const beside = values.with.map((path) => resolve(path));
  const joined = beside.filter((path) => existsSync(join(path, 'connections.json')));
  const projects = [root, ...joined].map(readProject);
  const result = connect(projects);
  if (values.on) {
    if (!result.things.has(values.on) && !result.outside.has(values.on)) throw new Error(`Nothing is named ${values.on}`);
    const users = result.reliedOnBy.get(values.on) ?? [];
    console.log(`${values.on}: ${result.things.get(values.on)?.title ?? 'in another project'}\n${users.length ? users.map((name) => `- ${name}`).join('\n') : 'Nothing relies on it.'}`);
    return;
  }
  const problems = [...projects.flatMap((project) => project.problems), ...result.problems];
  const warnings = projects.flatMap((project) => project.warnings);
  for (const path of beside) if (!joined.includes(path)) warnings.push(`${basename(path)} has no connections.json here, so links into it were not checked`);
  if (values.json) {
    const things = [...result.things.values()].filter(({ citesOnly }) => !citesOnly).map(({ digest: _, ...thing }) => thing);
    console.log(JSON.stringify({ problems, things }, null, 2));
    if (problems.length && !values.advise) process.exitCode = 1;
    return;
  }
  const lines = ['## Connections', '', `${result.things.size} named things, ${result.links} links, ${problems.length} broken, ${warnings.length} to look at.`];
  const section = (title, items) => { if (items.length) lines.push('', `### ${title}`, '', ...items.map((item) => `- ${item}`)); };
  section('Broken', problems);
  section('To look at', warnings);
  if (values.since) {
    const before = readRevision(root, values.since);
    // Changes are this project's own. What relies on them can be in any project read beside it.
    const after = { things: projects[0].things, reliedOnBy: result.reliedOnBy };
    if (!before) lines.push('', 'The branch this compares with has no connections yet.');
    else section('What this change touches', compare(before, after).map(({ name, title, kind, users }) => `**${name}** ${kind}: ${title}${users.length ? `. Relied on by ${users.join(', ')}` : ''}`));
  }
  section('Links into other projects, not checked in this run', [...result.outside].map(([name, users]) => `${name}, from ${users.join(', ')}`));
  console.log(lines.join('\n'));
  if (problems.length && !values.advise) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
