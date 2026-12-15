/**
 * U-22: a corrupt refined.sqlite must NOT kill the MCP server at boot.
 *
 * Evidence source: A (repo source, dist build). Everything runs in os.tmpdir().
 * Run (needs `npm run build` first): node reviews/repro-2026-11-23/selfaudit-refined-down.mjs
 *
 * History:
 *   before the fix — garbage/directory shapes exited 1 with a raw stack and
 *   the corrupt file was left untouched (no quarantine);
 *   after the fix  — the files are quarantined as *.corrupt-<ts> (kept for
 *   inspection), an empty store is rebuilt, the server boots (exit 0) and
 *   reports the quarantine on stderr.
 */
import os from 'os';
import path from 'path';
import fs from 'fs';
import { spawn } from 'child_process';

const REPO = path.resolve(new URL('../../', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
const { computeWorkspaceId } = await import(
  'file:///' + path.join(REPO, 'dist/utils/paths.js').replace(/\\/g, '/')
);

const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'v06-refined-down-'));
const cwd = path.join(workDir, 'ws');
fs.mkdirSync(cwd, { recursive: true });
const storeRoot = path.join(workDir, 'store');
const wsId = computeWorkspaceId(cwd.replace(/\\/g, '/'));
const refinedDir = path.join(storeRoot, wsId, 'refined');
fs.mkdirSync(refinedDir, { recursive: true });
const dbFile = path.join(refinedDir, 'refined.sqlite');

async function boot(label) {
  const child = spawn(process.execPath, [path.join(REPO, 'dist', 'server.js')], {
    cwd,
    env: { ...process.env, MEMORY_STORE_ROOT: storeRoot, KIMI_MEMORY_BG_INDEX: '0' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stderr = '';
  child.stderr.on('data', (d) => (stderr += d));
  const result = await new Promise((resolve) => {
    const t = setTimeout(() => {
      child.kill('SIGKILL');
      resolve('TIMEOUT (process kept running)');
    }, 8000);
    child.on('exit', (code, signal) => {
      clearTimeout(t);
      resolve(signal ? `signal:${signal}` : `exit code ${code}`);
    });
  });
  await new Promise((r) => setTimeout(r, 200));
  console.log(`${label}\n  boot: ${result}\n  stderr: ${stderr.trim().split('\n')[0] || '(empty)'}`);
  const quarantined = fs.existsSync(refinedDir)
    ? fs.readdirSync(refinedDir).filter((name) => name.startsWith('refined.sqlite.corrupt-'))
    : [];
  return { result, stderr, quarantined };
}

// Case 1: garbage bytes — must be quarantined and rebuilt, server boots.
fs.writeFileSync(dbFile, Buffer.from('NOT A SQLITE DATABASE '.repeat(8), 'utf8'));
const c1 = await boot('case1: garbage bytes as refined.sqlite');
const quarantined1 = c1.quarantined;
console.log(
  `  quarantined: ${quarantined1.join(', ') || '(none)'}; original bytes preserved: ${
    quarantined1.some((name) => fs.readFileSync(path.join(refinedDir, name), 'utf8').startsWith('NOT A SQLITE'))
  }`,
);

// Case 2: zero-byte file (a valid empty database — must NOT be quarantined).
fs.rmSync(path.join(refinedDir, 'refined.sqlite'), { force: true });
for (const name of fs.readdirSync(refinedDir).filter((n) => n.includes('.corrupt-'))) {
  fs.rmSync(path.join(refinedDir, name), { force: true });
}
fs.writeFileSync(dbFile, Buffer.alloc(0));
const c2 = await boot('case2: zero-byte refined.sqlite (control)');
console.log(`  quarantined: ${c2.quarantined.join(', ') || '(none — correct)'}`);

// Case 3: refined.sqlite is a directory — quarantined and rebuilt.
fs.rmSync(dbFile, { force: true });
fs.mkdirSync(dbFile);
const c3 = await boot('case3: refined.sqlite is a directory');
console.log(`  quarantined: ${c3.quarantined.join(', ') || '(none)'}`);

fs.rmSync(workDir, { recursive: true, force: true });
console.log(
  `\ncase1 boots + quarantined: ${c1.result === 'exit code 0' && quarantined1.length > 0}`,
);
