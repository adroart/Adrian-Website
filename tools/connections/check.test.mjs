import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./check.mjs', import.meta.url));
let root;
const write = (path, text) => { mkdirSync(dirname(join(root, path)), { recursive: true }); writeFileSync(join(root, path), text); };
const page = (id, relations = '') => `---\ntitle: "${id}"\nkg:\n  id: ${id}\n  type: document\n  status: active\n  audience: private\n${relations}---\n\nText.\n`;
const run = (...args) => spawnSync(process.execPath, [script, '--root', join(root, 'one'), ...args], { encoding: 'utf8' });
const rules = (rows) => `| # | Rule |\n|---|---|\n${rows.map(([id, text]) => `| ${id} | ${text} |`).join('\n')}\n`;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'connections-test-'));
  write('one/connections.json', JSON.stringify({
    project: 'one', neighbours: ['two'], pages: ['docs/*.md'],
    registers: [
      { file: 'rules.md', kind: 'rule', key: '#', overruled: '\\| SUPERSEDED by ([A-Z]\\d+)' },
      { file: 'parts.md', kind: 'part', key: 'Part', dependsOn: 'Relies on', home: 'Home' },
    ],
    citations: [{ files: ['plans/*.md', 'code/*.ts'], ignore: [] }],
  }));
  write('one/rules.md', rules([['G1', 'Size'], ['G2', 'Codes last for good']]));
  write('one/parts.md', '| Part | Relies on | Home |\n|---|---|---|\n| piece | nothing | `code/piece.ts` |\n| code | `one:part:piece` `one:rule:G2` | `code/piece.ts` |\n');
  write('one/code/piece.ts', '// rule G2\n');
  write('one/plans/a.md', 'Follows G1.\n');
  write('one/docs/link.md', page('one:link', '  relations:\n    depends_on: ["two:card"]\n'));
  write('two/connections.json', JSON.stringify({ project: 'two', neighbours: ['one'], pages: ['*.md'] }));
  write('two/card.md', page('two:card'));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('connections check', () => {
  it('passes when every link leads somewhere', () => {
    const { status, stdout } = run();
    assert.equal(status, 0, stdout);
    assert.match(stdout, /0 broken, 0 to look at/);
    assert.match(stdout, /two:card, from one:link/);
  });

  it('reads both sides of a crossing, and hands its row over as data', () => {
    write('one/connections.json', JSON.stringify({ project: 'one', neighbours: ['two'], registers: [
      { file: 'parts.md', kind: 'part', key: 'Part' },
      { file: 'crossings.md', kind: 'crossing', key: 'Crossing', dependsOn: ['From', 'To'] }] }));
    write('one/crossings.md', '| Crossing | From | To | State |\n|---|---|---|---|\n| over | `one:part:piece` | `two:card` | Half |\n');
    const { status, stdout } = run('--json', '--with', join(root, 'two'));
    assert.equal(status, 0, stdout);
    const over = JSON.parse(stdout).things.find(({ name }) => name === 'one:crossing:over');
    assert.deepEqual(over.dependsOn, ['one:part:piece', 'two:card']);
    assert.equal(over.row.state, 'Half');
    assert.match(run('--on', 'two:card').stdout, /one:crossing:over/);
  });

  it('names what relies on a thing', () => {
    const { stdout } = run('--on', 'one:rule:G2');
    assert.match(stdout, /one:part:code/);
    assert.match(stdout, /one:file:code\/piece\.ts/);
  });

  it('fails on a missing part, and only warns with --advise', () => {
    write('one/parts.md', '| Part | Relies on | Home |\n|---|---|---|\n| code | `one:part:piece` | `code/piece.ts` |\n');
    assert.equal(run().status, 1);
    assert.match(run().stdout, /parts\.md.*one:part:piece/);
    assert.equal(run('--advise').status, 0);
  });

  it('fails when a home is gone or a name is used twice', () => {
    write('one/docs/again.md', page('one:link'));
    rmSync(join(root, 'one/code/piece.ts'));
    const { stdout } = run();
    assert.match(stdout, /one:link is named twice/);
    assert.match(stdout, /its home code\/piece\.ts does not exist/);
  });

  it('points at a number given a second meaning', () => {
    for (const line of ['| G2 | Another thing |', '### G2 · Another thing', '1. **G2 · Another thing.**', '**G2 Another thing.** More']) {
      write('one/plans/b.md', `${line}\n`);
      assert.match(run().stdout, /plans\/b\.md gives its own meaning to numbers that belong to rules\.md: G2/, line);
    }
  });

  it('points at a page that follows a replaced rule', () => {
    write('one/rules.md', rules([['G1', 'SUPERSEDED by G2'], ['G2', 'Codes last for good']]));
    assert.match(run().stdout, /plans\/a\.md still relies on G1, which G2 replaced/);
    write('one/plans/a.md', 'Was G1, now G2.\n');
    assert.match(run().stdout, /0 to look at/);
  });

  it('checks links into another project', () => {
    assert.match(run('--with', join(root, 'two')).stdout, /0 broken/);
    rmSync(join(root, 'two/card.md'));
    const { status, stdout } = run('--with', join(root, 'two'));
    assert.equal(status, 1);
    assert.match(stdout, /two:card/);
  });

  it('names a set of numbered files without a kg: header', () => {
    write('two/connections.json', JSON.stringify({ project: 'two', neighbours: ['one'], pages: ['*.md'], series: [{ files: ['cards/*.md'], kind: 'card', key: 'number', title: 'card_name' }] }));
    write('two/cards/08.md', '---\nnumber: 8\ncard_name: "The Well"\n---\n');
    write('one/docs/link.md', page('one:link', '  relations:\n    depends_on: ["two:card:8"]\n'));
    assert.match(run('--with', join(root, 'two')).stdout, /0 broken/);
    assert.match(run('--with', join(root, 'two'), '--on', 'two:card:8').stdout, /two:card:8: The Well\n- one:link/);
    write('two/cards/09.md', 'No header.\n');
    assert.match(run('--with', join(root, 'two')).stdout, /09\.md: no "number"/);
  });

  it('says when another project has not joined yet', () => {
    rmSync(join(root, 'two/connections.json'));
    const { status, stdout } = run('--with', join(root, 'two'));
    assert.equal(status, 0);
    assert.match(stdout, /two has no connections\.json here/);
  });

  it('refuses a neighbour nobody declared', () => {
    write('one/docs/link.md', page('one:link', '  relations:\n    depends_on: ["three:card"]\n'));
    assert.equal(run().status, 1);
  });

  it('says what a change touches', () => {
    const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: join(root, 'one') });
    git('init', '-q'); git('add', '.'); git('commit', '-qm', 'before'); git('tag', 'before');
    write('one/rules.md', rules([['G1', 'Size'], ['G2', 'Codes last for a while']]));
    git('commit', '-qam', 'after');
    const { stdout } = run('--since', 'before');
    assert.match(stdout, /\*\*one:rule:G2\*\* changed: Codes last for a while\. Relied on by one:file:code\/piece\.ts, one:part:code/);
    assert.doesNotMatch(stdout, /one:rule:G1\*\*/);
  });

  it('says when a change touches another project, and leaves that project\'s own pages out', () => {
    const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: join(root, 'one') });
    write('two/card.md', page('two:card', '  relations:\n    depends_on: ["one:rule:G2"]\n'));
    git('init', '-q'); git('add', '.'); git('commit', '-qm', 'before'); git('tag', 'before');
    write('one/rules.md', rules([['G1', 'Size'], ['G2', 'Codes last for a while']]));
    git('commit', '-qam', 'after');
    const { stdout } = run('--since', 'before', '--with', join(root, 'two'));
    assert.match(stdout, /\*\*one:rule:G2\*\* changed: .*Relied on by one:file:code\/piece\.ts, one:part:code, two:card$/m);
    assert.doesNotMatch(stdout, /\*\*two:card\*\*/);
  });
});
