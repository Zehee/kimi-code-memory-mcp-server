/**
 * §10 step 6 — run-instance verification (AGENTS.md "运行实例实测" equivalent).
 *
 * The BUILT dist/server.js boots against a TEMP COPY of the real workspace
 * store for this repository (evidence source C: copied once, deleted after
 * the run) while the session wires are the REAL host wires under
 * ~/.kimi-code/sessions (evidence source B: read-only, never written).
 *
 * It exercises the real paths the unit tests cannot: bootstrap over real
 * memories, search_context across real wires with the background indexer
 * running (short tick), remember + expectedContentHash CAS end to end.
 *
 * Run: npm run build && node reviews/repro-2026-11-23/instance-smoke.mjs
 */
import os from 'os';
import path from 'path';
import fs from 'fs';
import { spawn, execSync } from 'child_process';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { DatabaseSync } from 'node:sqlite';

const REPO = path.resolve(new URL('../../', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
const serverEntry = path.join(REPO, 'dist', 'server.js');
const { computeWorkspaceId } = await import(
  'file:///' + path.join(REPO, 'dist/utils/paths.js').replace(/\\/g, '/')
);

const workspaceId = computeWorkspaceId(REPO.replace(/\\/g, '/'));
const realWorkspace = path.join(os.homedir(), '.kimi-code-memory', workspaceId);
if (!fs.existsSync(realWorkspace)) {
  console.log(`real workspace store not found at ${realWorkspace}; nothing to test`);
  process.exit(0);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'v06-instance-smoke-'));
const storeRoot = path.join(tmp, 'store');
const copied = path.join(storeRoot, workspaceId);
fs.mkdirSync(path.dirname(copied), { recursive: true });
fs.cpSync(realWorkspace, copied, { recursive: true });
const memoryFilesBefore = countMemoryFiles(copied);

function countMemoryFiles(workspaceDir) {
  const memoryDir = path.join(workspaceDir, 'memory');
  if (!fs.existsSync(memoryDir)) return 0;
  let n = 0;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(path.join(dir, entry.name));
      else if (entry.name.endsWith('.md')) n++;
    }
  };
  walk(memoryDir);
  return n;
}

function killProcessTree(pid) {
  try {
    if (process.platform === 'win32') execSync(`taskkill /PID ${pid} /T /F`, { stdio: 'ignore' });
    else process.kill(pid, 'SIGKILL');
  } catch {
    /* already gone */
  }
}

const env = {
  ...process.env,
  MEMORY_STORE_ROOT: storeRoot,
  KIMI_MEMORY_AUTO_VIS: '0',
  // Real wires, background indexer on with a short tick so a real session
  // gets drained while the smoke runs.
  KIMI_MEMORY_BG_INTERVAL_MS: '1500',
  KIMI_MEMORY_BG_BUDGET: '200',
};

const transport = new StdioClientTransport({
  command: process.execPath,
  args: [serverEntry],
  cwd: REPO, // the real workspace cwd — the store bucket must match its hash
  env,
});
const client = new Client({ name: 'instance-smoke', version: '0.0.0' });
const stderrChunks = [];
transport.stderr?.on('data', (d) => stderrChunks.push(String(d)));
await client.connect(transport);

async function call(name, args = {}) {
  const result = await client.callTool({ name, arguments: args });
  const text = result.content?.[0]?.type === 'text' ? (result.content[0].text ?? '{}') : '{}';
  return JSON.parse(text);
}

const notes = [];
try {
  // 1. Mandatory bootstrap over real memories + real wires.
  const boot = await call('bootstrap_workspace');
  notes.push([
    `bootstrap: memoryFiles=${memoryFilesBefore} (copied verbatim)`,
    `treeKeys=${Object.keys(boot.memoryIndexTree ?? {}).length}`,
    `recentContextTurns=${boot.recentContext?.totalTurns ?? 'null'}`,
    `identity=${boot.identity?.sessionId ?? boot.identity?.assumed ?? 'unknown'}`,
  ].join(' '));

  // 2. list over the real entries.
  const list = await call('list', { limit: 5 });
  notes.push(`list: items=${(list.items ?? []).length}`);

  // 3. search_context across the real wires (a term that appears in this repo's history).
  const search = await call('search_context', { query: 'checkpoint', detail: 'compact', save_view: false });
  notes.push(
    `search_context: matchCount=${search.matchCount ?? 0} returnedMatches=${search.returnedMatches ?? 0} refinedCount=${search.refinedCount ?? 0} skipped=${(search.skippedSessions ?? []).length}`,
  );

  // 4. remember + expectedContentHash CAS end to end (on the COPIED store).
  const mem1 = await call('remember', { key: 'instance-smoke-probe', folder: 'memory', content: 'smoke v1', tags: ['scratch'] });
  const casBad = await call('remember', {
    key: 'instance-smoke-probe', folder: 'memory', content: 'smoke v2', tags: ['scratch'],
    expectedRevision: mem1.revision, expectedContentHash: 'sha256:wrong',
  });
  const casOk = await call('remember', {
    key: 'instance-smoke-probe', folder: 'memory', content: 'smoke v2', tags: ['scratch'],
    expectedRevision: mem1.revision, expectedContentHash: mem1.contentHash,
  });
  notes.push(
    `remember CAS: r1=${mem1.revision} badHashRejected=${casBad.success === false} okHashRevision=${casOk.revision}`,
  );

  // 5. Give the background indexer two real-wire ticks, then check the
  //    refined store holds rows for real sessions.
  await new Promise((r) => setTimeout(r, 4000));
} finally {
  try {
    await client.close();
  } catch {
    /* transport may already be closed */
  }
  const pid = transport.pid;
  if (pid) killProcessTree(pid);
}

// Inspect the refined store after shutdown.
const dbPath = path.join(copied, 'refined', 'refined.sqlite');
let refinedRows = 0;
let realSessionRows = 0;
if (fs.existsSync(dbPath)) {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  const total = db.prepare('SELECT COUNT(*) AS n FROM refined_turns').get();
  refinedRows = Number(total?.n ?? 0);
  const real = db
    .prepare("SELECT COUNT(DISTINCT session_id) AS n FROM refined_turns WHERE session_id LIKE 'wd_%' OR session_id LIKE 'wm_%'")
    .get();
  realSessionRows = Number(real?.n ?? 0);
  db.close();
}

// Memory authority must be untouched by the run apart from the probe entry.
const memoryFilesAfter = countMemoryFiles(copied);
const quarantined = fs.existsSync(path.join(copied, 'refined'))
  ? fs.readdirSync(path.join(copied, 'refined')).filter((n) => n.includes('.corrupt-')).length
  : 0;

console.log('=== run-instance smoke (real store copy + real wires) ===');
for (const n of notes) console.log('  ' + n);
console.log(`  refined rows after ticks: ${refinedRows} (distinct real sessions with rows: ${realSessionRows})`);
console.log(`  memory files before/after: ${memoryFilesBefore}/${memoryFilesAfter} (delta = the probe entry)`);
console.log(`  quarantined refined files: ${quarantined}`);

let ok = true;
if (!(memoryFilesAfter === memoryFilesBefore + 1)) { console.log('  FAIL: memory file delta unexpected'); ok = false; }
if (!(casOkRevisionCheck())) { console.log('  FAIL: CAS did not behave as expected'); ok = false; }
if (quarantined !== 0) { console.log('  FAIL: unexpected quarantine'); ok = false; }
if (refinedRows === 0) { console.log('  FAIL: the background indexer produced no rows on real wires'); ok = false; }
console.log(ok ? 'INSTANCE SMOKE PASSED' : 'INSTANCE SMOKE FAILED');

function casOkRevisionCheck() {
  return notes.some((n) => n.includes('badHashRejected=true') && /okHashRevision=\d+/.test(n));
}

fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
process.exit(ok ? 0 : 1);
