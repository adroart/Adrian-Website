/**
 * Start and check Astra catalogue runs on innerstellar from Adrian's Mac.
 *   node scripts/astra-pc.mjs start <NN> [limit]   start batch NN and return at once
 *   node scripts/astra-pc.mjs status [NN]          see what is running or finished
 *   node scripts/astra-pc.mjs collect <NN>         bring the answer here and run the checker
 * Uses `ssh innerstellar` over Tailscale. Codex there is signed in with ChatGPT, no API key.
 */
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOST = 'innerstellar';
const SSH = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20', '-o', 'LogLevel=ERROR'];
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const REMOTE = 'C:/astra/astra-pc-run.mjs';
const [command, batch, limit = ''] = process.argv.slice(2);

function go(program, args) {
  const r = spawnSync(program, args, { encoding: 'utf8' });
  if (r.status !== 0) { console.error(r.stderr || r.stdout || String(r.error)); process.exit(r.status || 1); }
  return r.stdout.trim();
}
const remote = (line) => go('ssh', [...SSH, HOST, line]);

if ((command === 'start' || command === 'collect') && !/^\d\d$/.test(batch ?? '')) { console.error('give the batch as two digits, such as 01'); process.exit(2); }
if (!/^\d*$/.test(limit) || (batch && !/^\d\d$/.test(batch))) { console.error('batch and limit must be numbers'); process.exit(2); }

if (command === 'start') {
  go('scp', [...SSH, join(ROOT, 'scripts/astra-pc-run.mjs'), `${HOST}:${REMOTE}`]);
  // Windows ends a session's children when ssh closes, so the process is created outside it.
  const ps = `(Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine='node ${REMOTE} run ${batch} ${limit}'}).ReturnValue`;
  const code = remote(`powershell -NoProfile -EncodedCommand ${Buffer.from(`$ProgressPreference='SilentlyContinue';${ps}`, 'utf16le').toString('base64')}`);
  if (code !== '0') { console.error(`Windows refused to start it: ${code}`); process.exit(1); }
  spawnSync('sleep', ['5']);
  console.log(remote(`node ${REMOTE} status ${batch}`));
} else if (command === 'status') {
  console.log(remote(`node ${REMOTE} status ${batch ?? ''}`) || 'no runs yet');
} else if (command === 'collect') {
  const state = JSON.parse(remote(`node ${REMOTE} status ${batch}`).split('\n')[0]);
  if (state.state !== 'finished') { console.error(`batch ${batch}: ${state.state}${state.error ? `, ${state.error}` : ''}`); process.exit(1); }
  const file = `todo/astra/catalogue/batch-${batch}.output.json`;
  go('scp', [...SSH, `${HOST}:C:/astra/runs/batch-${batch}/output.json`, join(ROOT, file)]);
  const check = spawnSync('npm', ['run', '--silent', 'astra:check', '--', file], { cwd: ROOT, stdio: 'inherit' });
  process.exit(check.status ?? 1);
} else {
  console.error('usage: astra-pc.mjs start <NN> [limit] | status [NN] | collect <NN>');
  process.exit(2);
}
