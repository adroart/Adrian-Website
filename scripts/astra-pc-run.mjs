/**
 * Runs on innerstellar (Windows), never on the Mac. scripts/astra-pc.mjs copies it there.
 *   node astra-pc-run.mjs run <NN> [limit]   one batch through Codex with Astra, then exits
 *   node astra-pc-run.mjs status [NN]        what each run is doing
 * Astra gets a read-only sandbox: this script saves its answer, Astra writes nothing.
 */
import { spawn, spawnSync } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const CLONE = 'C:/astra/Adrian-Website';
const RUNS = 'C:/astra/runs';
const IMAGES = 'C:/astra/images';
const MODEL = 'gpt-6.3-astra';
const MAX_MINUTES = 90;
const MAX_WEEKLY_PERCENT = 40; // do not start a batch above this; the rest of the week's allowance is Adrian's
const [command, batch, limitText] = process.argv.slice(2);

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const readStatus = (name) => {
  const file = join(RUNS, name, 'status.json');
  if (!existsSync(file)) return null;
  const s = JSON.parse(readFileSync(file, 'utf8'));
  if (s.state === 'running' && !alive(s.pid)) s.state = 'stopped without finishing';
  return s;
};
/** Weekly ChatGPT allowance used, as Codex last recorded it on this computer. null when unknown. */
const weeklyPercent = () => {
  const root = join(homedir(), '.codex/sessions');
  if (!existsSync(root)) return null;
  const files = readdirSync(root, { recursive: true }).map(String).filter((f) => f.endsWith('.jsonl')).sort().reverse().slice(0, 10);
  for (const file of files) {
    const line = readFileSync(join(root, file), 'utf8').split('\n').filter((l) => l.includes('"rate_limits":{')).at(-1);
    const limits = line && JSON.parse(line).payload?.rate_limits;
    const weekly = [limits?.primary, limits?.secondary].find((l) => l?.window_minutes === 10080);
    if (weekly) return weekly.resets_at * 1000 < Date.now() ? 0 : weekly.used_percent;
  }
  return null;
};
const allRuns = () => (existsSync(RUNS) ? readdirSync(RUNS).filter((n) => n.startsWith('batch-')) : []);

if (command === 'status') {
  const names = batch ? [`batch-${batch}`] : allRuns();
  for (const name of names) console.log(JSON.stringify({ name, ...(readStatus(name) ?? { state: 'never started' }) }));
  console.log(`weekly allowance used: ${weeklyPercent() ?? 'unknown'}%`);
  if (existsSync(join(RUNS, 'refused.txt'))) console.log(`refused: ${readFileSync(join(RUNS, 'refused.txt'), 'utf8').trim()}`);
  process.exit(0);
}
if (command !== 'run' || !/^\d\d$/.test(batch ?? '')) { console.error('usage: run <NN> [limit] | status [NN]'); process.exit(2); }

const busy = allRuns().find((n) => readStatus(n)?.state === 'running');
if (busy) { console.error(`${busy} is already running; one at a time`); process.exit(1); }

const before = weeklyPercent();
if (before !== null && before >= MAX_WEEKLY_PERCENT) {
  // Recorded so `status` shows why nothing started; a finished answer for this batch is left alone.
  writeFileSync(join(RUNS, 'refused.txt'), `${new Date().toISOString()} batch ${batch}: ${before}% of the weekly allowance is used, the limit is ${MAX_WEEKLY_PERCENT}%\n`);
  process.exit(1);
}
rmSync(join(RUNS, 'refused.txt'), { force: true });

const dir = join(RUNS, `batch-${batch}`);
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
mkdirSync(IMAGES, { recursive: true });
const status = { state: 'running', pid: process.pid, model: MODEL, startedAt: new Date().toISOString(), weeklyPercentBefore: before };
const save = (patch) => writeFileSync(join(dir, 'status.json'), JSON.stringify(Object.assign(status, patch), null, 2));
save({ step: 'fetching images' });

try {
  let items = JSON.parse(readFileSync(join(CLONE, `todo/astra/catalogue/batch-${batch}.input.json`), 'utf8'));
  if (limitText) items = items.slice(0, Number(limitText));
  const missing = [];
  for (const image of items.flatMap((item) => item.images)) {
    const file = join(IMAGES, `${image.imageId.replace(/[^\w.-]/g, '_')}.jpg`);
    if (!existsSync(file)) {
      const res = await fetch(image.url).catch(() => null);
      if (res?.ok && (res.headers.get('content-type') ?? '').startsWith('image/')) writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    }
    if (existsSync(file)) image.file = file; else missing.push(image.imageId);
  }
  save({ step: 'Astra is working', items: items.length, imagesMissing: missing });

  const brief = readFileSync(join(CLONE, 'todo/astra/catalogue-sweep.md'), 'utf8');
  const rules = brief.slice(brief.indexOf('## Task'), brief.indexOf('## Stop'));
  const prompt = `${rules}
## This run
You are running unattended. The go-ahead is already given, so do not restate the task or ask questions.
Use the items below instead of opening the input file. Open every image from its local "file" path with your image viewing tool; do not judge an image you have not opened. Images with no "file" did not load.
Shell commands do not work here, so do not try any; everything you need is in this message. Do not write files, commit, or browse the web. Your final message must be only the JSON array, one row per item, with no code fence.

${JSON.stringify(items, null, 1)}
`;
  const out = openSync(join(dir, 'events.jsonl'), 'w');
  const err = openSync(join(dir, 'err.txt'), 'w');
  const child = spawn('codex', ['exec', '-m', MODEL, '-s', 'read-only', '-C', CLONE, '--color', 'never', '--json', '-o', join(dir, 'answer.txt').replaceAll('\\', '/'), '-'],
    { shell: true, stdio: ['pipe', out, err], windowsHide: true });
  child.stdin.end(prompt);
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f']); }, MAX_MINUTES * 60_000);
  const code = await new Promise((resolve) => child.on('close', resolve));
  clearTimeout(timer); closeSync(out); closeSync(err);
  if (timedOut) throw new Error(`stopped at the ${MAX_MINUTES} minute limit`);
  if (code !== 0) throw new Error(`codex exited ${code}; see err.txt and events.jsonl`);
  const rows = JSON.parse(readFileSync(join(dir, 'answer.txt'), 'utf8').trim().replace(/^```(?:json)?|```$/g, ''));
  writeFileSync(join(dir, 'output.json'), `${JSON.stringify(rows, null, 2)}\n`);
  const usage = readFileSync(join(dir, 'events.jsonl'), 'utf8').split('\n').filter((l) => l.includes('"turn.completed"')).map((l) => JSON.parse(l).usage).at(-1);
  save({ state: 'finished', step: 'done', rows: rows.length, usage, weeklyPercentAfter: weeklyPercent(), endedAt: new Date().toISOString() });
} catch (error) {
  save({ state: 'failed', error: String(error.message ?? error), endedAt: new Date().toISOString() });
  process.exitCode = 1;
}
