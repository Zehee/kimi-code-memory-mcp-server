process.env.KIMI_MEMORY_AUTO_VIS = '0';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import assert from 'assert';
import { execFileSync, spawn } from 'child_process';
import { RefinedManager } from '../src/refined-manager.js';
import { computeWorkspaceHash } from '../src/utils/paths.js';
import { runSetup } from '../src/setup.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '..');

const TEST_TEMP_PREFIXES = ['kimi-code-', 'kimi-memory-', 'refined-'];
const SERVER_MARKER = path.join(projectRoot, 'src', 'server.ts');
const WORKER = path.join(__dirname, 'helpers', 'storage-worker.ts');

cleanupTempDirectories();
killOrphanedTestServers();

const testStoreRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'kimi-code-memory-test-'));
process.env.MEMORY_STORE_ROOT = testStoreRoot;

function cleanupTempDirectories() {
  // Clean up any leftover test temp directories from previous interrupted runs.
  for (const entry of fs.readdirSync(os.tmpdir(), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    if (!TEST_TEMP_PREFIXES.some((prefix) => entry.name.startsWith(prefix))) continue;
    try {
      fs.rmSync(path.join(os.tmpdir(), entry.name), {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 100,
      });
    } catch {
      // Ignore Windows lock cleanup issues.
    }
  }
}

function killOrphanedTestServers() {
  // On Windows, previous interrupted test runs may leave node.exe processes holding
  // the SQLite lock and listening ports. Kill any node.exe that was started from
  // this project's source server entry point (but never the installed dist binary).
  if (process.platform !== 'win32') return;
  try {
    const ps =
      'Get-WmiObject Win32_Process -Filter "Name=\'node.exe\'" | Select-Object ProcessId,CommandLine | ConvertTo-Json -Compress';
    const output = execFileSync('powershell', ['-NoProfile', '-Command', ps], {
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const parsed = JSON.parse(output) as
      | { ProcessId?: number; CommandLine?: string }
      | Array<{ ProcessId?: number; CommandLine?: string }>;
    const procs = Array.isArray(parsed) ? parsed : [parsed];
    for (const proc of procs) {
      const pid = proc.ProcessId;
      const cmdLine = proc.CommandLine ?? '';
      if (!pid || !cmdLine.includes(SERVER_MARKER)) continue;
      if (cmdLine.includes('.kimi-code') && cmdLine.includes('dist\\server.js')) continue;
      try {
        execFileSync('taskkill', ['/T', '/F', '/PID', String(pid)], {
          windowsHide: true,
          stdio: ['ignore', 'ignore', 'ignore'],
        });
      } catch {
        // Already exited or access denied; ignore.
      }
    }
  } catch {
    // WMIC/PowerShell may be unavailable; ignore.
  }
}

function cleanup() {
  try {
    fs.rmSync(testStoreRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  } catch {
    // Ignore Windows lock cleanup issues.
  }
  killOrphanedTestServers();
  cleanupTempDirectories();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseJsonResult(toolResult: unknown): any {
  const result = toolResult as { content: Array<{ type: string; text?: string }> };
  const text = result.content.find((c) => c.type === 'text')?.text;
  return JSON.parse(text as string);
}

function killProcessTree(pid: number | null) {
  if (pid === null) return;
  if (process.platform === 'win32') {
    try {
      execFileSync('taskkill', ['/T', '/F', '/PID', String(pid)], {
        windowsHide: true,
        stdio: ['ignore', 'ignore', 'ignore'],
      });
    } catch {
      // Already exited or access denied; ignore.
    }
  } else {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      // Already exited; ignore.
    }
  }
}

async function withClient(fn: (client: Client) => Promise<unknown>) {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) env[key] = value;
  }
  const transport = new StdioClientTransport({
    command: 'npx',
    args: ['tsx', path.join(projectRoot, 'src', 'server.ts')],
    env,
  });
  const client = new Client({ name: 'test-client', version: '0.1.0' });
  await client.connect(transport);
  const pid = transport.pid;

  try {
    return await fn(client);
  } finally {
    await transport.close();
    // On Windows the SDK's graceful close is unreliable; ensure the whole tree is gone.
    killProcessTree(pid);
  }
}

function createTempSessionWire(
  sessionsRoot: string,
  workspaceDirName: string,
  sessionId: string,
  turns: Array<{ user: string; agent: string; timestamp: string }>,
) {
  const sessionDir = path.join(sessionsRoot, workspaceDirName, sessionId, 'agents', 'main');
  fs.mkdirSync(sessionDir, { recursive: true });
  const wirePath = path.join(sessionDir, 'wire.jsonl');
  const lines: string[] = [];
  for (let i = 0; i < turns.length; i++) {
    const turn = turns[i];
    lines.push(
      JSON.stringify({
        type: 'turn.prompt',
        time: turn.timestamp,
        input: [{ type: 'text', text: turn.user }],
      }),
    );
    lines.push(
      JSON.stringify({
        type: 'context.append_loop_event',
        time: turn.timestamp,
        event: { type: 'step.begin', turnId: i },
      }),
    );
    lines.push(
      JSON.stringify({
        type: 'context.append_loop_event',
        time: turn.timestamp,
        event: { type: 'content.part', turnId: i, part: { type: 'text', text: turn.agent } },
      }),
    );
  }
  fs.writeFileSync(wirePath, lines.join('\n') + '\n', 'utf8');
  return wirePath;
}

async function testGetCurrentWorkspace() {
  await withClient(async (client) => {
    const result = parseJsonResult(
      await client.callTool({ name: 'get_current_workspace', arguments: {} }),
    );
    assert(result.workspaceId.startsWith('workspace-'));
    assert(fs.existsSync(result.storePath), 'store path should exist');
  });
}

async function testRememberAndRecall() {
  await withClient(async (client) => {
    await client.callTool({
      name: 'remember',
      arguments: {
        key: 'test-decision',
        folder: 'memory/decisions',
        content: '# Test Decision\n\nWe chose A over B.',
        tags: ['decision', 'test'],
      },
    });

    const result = parseJsonResult(
      await client.callTool({
        name: 'recall',
        arguments: { key: 'test-decision', folder: 'memory/decisions' },
      }),
    );
    assert(result.found);
    assert(result.content.includes('We chose A over B'));
    assert(result.tags.includes('decision'));
  });
}

async function testRevisionConflictAndEmptyTags() {
  await withClient(async (client) => {
    const created = parseJsonResult(
      await client.callTool({
        name: 'remember',
        arguments: {
          key: 'revision-test',
          folder: 'memory/decisions',
          content: 'first revision',
          tags: ['decision'],
        },
      }),
    );
    assert(created.success, JSON.stringify(created));
    assert(typeof created.id === 'string' && created.id.length > 0);
    assert(Number.isInteger(created.revision));
    assert(typeof created.contentHash === 'string' && created.contentHash.length > 0);

    const conflict = parseJsonResult(
      await client.callTool({
        name: 'remember',
        arguments: {
          key: 'revision-test',
          folder: 'memory/decisions',
          content: 'must not overwrite',
          expectedRevision: created.revision + 1,
        },
      }),
    );
    assert(conflict.error, 'stale expectedRevision must be rejected');

    const updated = parseJsonResult(
      await client.callTool({
        name: 'remember',
        arguments: {
          key: 'revision-test',
          folder: 'memory/decisions',
          content: 'second revision',
          tags: [],
          expectedRevision: created.revision,
        },
      }),
    );
    assert(updated.success, JSON.stringify(updated));
    assert(updated.revision > created.revision);

    const recalled = parseJsonResult(
      await client.callTool({
        name: 'recall',
        arguments: { key: 'revision-test', folder: 'memory/decisions' },
      }),
    );
    assert(recalled.found);
    assert.strictEqual(recalled.content, 'second revision');
    assert.deepStrictEqual(recalled.tags, []);
    assert.strictEqual(recalled.id, created.id);
  });
}

async function testSearch() {
  await withClient(async (client) => {
    await client.callTool({
      name: 'remember',
      arguments: {
        key: 'searchable-item',
        content: 'This contains unique_search_term_xyz.',
        tags: ['knowledge'],
      },
    });

    const result = parseJsonResult(
      await client.callTool({ name: 'search', arguments: { query: 'unique_search_term_xyz' } }),
    );
    assert(result.items.length >= 1);
    assert(result.items.some((i: { key: string }) => i.key === 'searchable-item'));

    await client.callTool({
      name: 'remember',
      arguments: {
        key: 'nested-search-item',
        folder: 'memory/decisions',
        content: 'Nested folder search marker nested_filter_marker.',
        tags: ['decision'],
      },
    });
    await client.callTool({
      name: 'remember',
      arguments: {
        key: 'notes-search-item',
        folder: 'notes',
        content: 'Notes search marker nested_filter_marker.',
        tags: ['scratch'],
      },
    });
    const parentSearch = parseJsonResult(
      await client.callTool({
        name: 'search',
        arguments: { query: 'nested_filter_marker', folder: 'memory' },
      }),
    );
    assert(
      parentSearch.items.some((i: { key: string }) => i.key === 'nested-search-item'),
      'search on memory must include nested memory/decisions entries',
    );
    assert(
      !parentSearch.items.some((i: { key: string }) => i.key === 'notes-search-item'),
      'search on memory must exclude notes/ entries',
    );
    const nestedSearch = parseJsonResult(
      await client.callTool({
        name: 'search',
        arguments: { query: 'nested_filter_marker', folder: 'memory/decisions' },
      }),
    );
    assert(
      nestedSearch.items.some((i: { key: string }) => i.key === 'nested-search-item'),
      'search on a nested folder must include its entries',
    );
    const notesSearch = parseJsonResult(
      await client.callTool({
        name: 'search',
        arguments: { query: 'nested_filter_marker', folder: 'notes' },
      }),
    );
    assert(
      notesSearch.items.some((i: { key: string }) => i.key === 'notes-search-item'),
      'search on notes must include notes entries',
    );
  });
}

async function testListAndTags() {
  await withClient(async (client) => {
    const listResult = parseJsonResult(await client.callTool({ name: 'list', arguments: {} }));
    assert(Array.isArray(listResult.items));
    assert(listResult.items.length >= 1);

    const tagsResult = parseJsonResult(await client.callTool({ name: 'list_tags', arguments: {} }));
    assert(Array.isArray(tagsResult.tags));

    const memoryList = parseJsonResult(
      await client.callTool({ name: 'list', arguments: { folder: 'memory' } }),
    );
    assert(
      memoryList.items.some((i: { folder: string }) => i.folder === 'memory/decisions'),
      'list on memory must include descendant folders',
    );
    const notesList = parseJsonResult(
      await client.callTool({ name: 'list', arguments: { folder: 'notes' } }),
    );
    assert(
      notesList.items.every((i: { folder: string }) => i.folder === 'notes'),
      'list on notes must stay inside notes/',
    );
  });
}

async function testMoveAndDelete() {
  await withClient(async (client) => {
    await client.callTool({
      name: 'remember',
      arguments: { key: 'move-me', content: 'content', tags: ['move'] },
    });

    const moveResult = parseJsonResult(
      await client.callTool({
        name: 'move',
        arguments: { key: 'move-me', toFolder: 'memory/decisions', newKey: 'moved-item' },
      }),
    );
    assert(moveResult.success);

    const old = parseJsonResult(
      await client.callTool({ name: 'recall', arguments: { key: 'move-me' } }),
    );
    assert(!old.found);

    const moved = parseJsonResult(
      await client.callTool({
        name: 'recall',
        arguments: { key: 'moved-item', folder: 'memory/decisions' },
      }),
    );
    assert(moved.found);

    const deleteResult = parseJsonResult(
      await client.callTool({
        name: 'delete',
        arguments: { key: 'moved-item', folder: 'memory/decisions' },
      }),
    );
    assert(deleteResult.success);
  });
}

async function testOrganizeMemories() {
  await withClient(async (client) => {
    const prepare = parseJsonResult(
      await client.callTool({ name: 'organize_memories', arguments: {} }),
    );
    assert(prepare.stage === 'prepare');

    const store = parseJsonResult(
      await client.callTool({
        name: 'organize_memories',
        arguments: { content: '# Workspace Essence\n\nTest essence.' },
      }),
    );
    assert(store.success);
    assert(store.contentSize > 0);

    const bootstrap = parseJsonResult(
      await client.callTool({ name: 'bootstrap_workspace', arguments: {} }),
    );
    assert(bootstrap.essence.found);
    assert(bootstrap.memoryIndexTree.includes('memory/'));
  });
}

function withTestTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

async function testStartupHandshakeNotBlockedByWorkspaceLock() {
  const cwd = process.cwd().split(path.sep).join('/');
  const workspaceId = `workspace-${computeWorkspaceHash(cwd)}`;
  const storeRoot = path.join(testStoreRoot, workspaceId);
  fs.mkdirSync(storeRoot, { recursive: true });

  // Hold the workspace lock through another process until we release it:
  // startup recovery must wait, the MCP handshake and tools/list must not.
  const worker = spawn(
    process.execPath,
    ['--import', 'tsx', WORKER, storeRoot, 'hold-lock-until-release'],
    { cwd: projectRoot, stdio: ['pipe', 'pipe', 'pipe'] },
  );
  let workerErr = '';
  worker.stderr.on('data', (chunk) => {
    workerErr += String(chunk);
  });

  try {
    await withTestTimeout(
      new Promise<void>((resolve, reject) => {
        let out = '';
        worker.stdout.on('data', (chunk) => {
          out += String(chunk);
          if (out.includes('LOCKED')) resolve();
        });
        worker.on('exit', (code) => {
          reject(new Error(`lock worker exited early (code ${code}): ${workerErr}`));
        });
      }),
      15000,
      'lock worker acquisition',
    );

    const env: Record<string, string> = {};
    for (const [key, value] of Object.entries(process.env)) {
      if (value !== undefined) env[key] = value;
    }
    const transport = new StdioClientTransport({
      command: 'npx',
      args: ['tsx', path.join(projectRoot, 'src', 'server.ts')],
      env,
    });
    const client = new Client({ name: 'startup-lock-test', version: '0.1.0' });
    await withTestTimeout(client.connect(transport), 15000, 'initialize handshake');

    try {
      const listed = await withTestTimeout(client.listTools(), 15000, 'tools/list');
      assert(
        listed.tools.some((tool) => tool.name === 'bootstrap_workspace'),
        'tools/list returns the tool schema during recovery',
      );
      assert.strictEqual(worker.exitCode, null, 'the workspace lock is still held');

      // Lazy refined store: the handshake and a tool that does not need it
      // must not open refined.sqlite ahead of time.
      const refinedDb = path.join(storeRoot, 'refined', 'refined.sqlite');

      let callSettled = false;
      const callPromise = client
        .callTool({ name: 'get_current_workspace', arguments: {} })
        .then((result) => {
          callSettled = true;
          return parseJsonResult(result) as { workspaceId?: string };
        });
      await new Promise((resolve) => setTimeout(resolve, 400));
      assert.strictEqual(
        callSettled,
        false,
        'tool calls wait for startup recovery to finish',
      );

      worker.stdin.end('release\n');
      const workspace = await withTestTimeout(callPromise, 15000, 'first tool call');
      assert.strictEqual(workspace.workspaceId, workspaceId);
      assert(!fs.existsSync(refinedDb), 'refined store opens only on demand');
    } finally {
      await transport.close();
      killProcessTree(transport.pid);
    }
  } finally {
    if (worker.exitCode === null) worker.kill();
  }
}

async function testSyncWorkspaceIndex() {
  await withClient(async (client) => {
    await client.callTool({
      name: 'remember',
      arguments: {
        key: 'index-test-item',
        content: 'index test content',
        tags: ['knowledge'],
      },
    });

    const result = parseJsonResult(
      await client.callTool({ name: 'sync_workspace_index', arguments: {} }),
    );
    assert(result.synced);
  });
}

async function testBootstrapReportsCorruptFile() {
  // Review round 6 follow-up: bootstrap_workspace must surface reconcile
  // problems (corrupt files) instead of silently swallowing them.
  await withClient(async (client) => {
    await client.callTool({
      name: 'remember',
      arguments: { key: 'healthy-item', content: 'healthy content', tags: ['knowledge'] },
    });

    // A memory file that fails strict frontmatter parsing.
    const workspaceId = (
      parseJsonResult(
        await client.callTool({ name: 'get_current_workspace', arguments: {} }),
      ) as { workspaceId: string }
    ).workspaceId;
    const storeRoot = path.join(testStoreRoot, workspaceId);
    const brokenPath = path.join(storeRoot, 'memory', 'bootstrap-broken.md');
    const brokenBody = ['---', 'key: "a"', 'key: "b"', '---', '', 'broken body'].join('\n');
    fs.writeFileSync(brokenPath, brokenBody, 'utf8');

    const boot = parseJsonResult(
      await client.callTool({ name: 'bootstrap_workspace', arguments: {} }),
    ) as { indexIssues?: { corruptFiles: string[]; errors: string[] } };
    assert(boot.indexIssues, 'bootstrap exposes indexIssues');
    assert(
      boot.indexIssues.corruptFiles.some((f) => f.includes('bootstrap-broken.md')),
      `the corrupt file is reported: ${JSON.stringify(boot.indexIssues.corruptFiles)}`,
    );
    assert(
      boot.indexIssues.errors.length > 0,
      'the errors array carries the parse failure',
    );

    // Repair the file: the issue clears on the next bootstrap.
    const fixedBody = [
      '---',
      'key: "bootstrap-broken"',
      'title: "Fixed"',
      '---',
      '',
      'fixed body',
    ].join('\n');
    fs.writeFileSync(brokenPath, fixedBody, 'utf8');
    const boot2 = parseJsonResult(
      await client.callTool({ name: 'bootstrap_workspace', arguments: {} }),
    ) as { indexIssues: { corruptFiles: string[]; errors: string[] } };
    assert(
      !boot2.indexIssues.corruptFiles.some((f) => f.includes('bootstrap-broken.md')),
      'a repaired file clears the report',
    );
    fs.rmSync(brokenPath, { force: true });
  });
}

async function testTagThemeAndTrace() {
  await withClient(async (client) => {
    await client.callTool({
      name: 'remember',
      arguments: {
        key: 'theme-memory',
        folder: 'memory/knowledge',
        content: 'A piece of knowledge tied to a theme.',
        tags: ['knowledge'],
      },
    });

    const tagResult = parseJsonResult(
      await client.callTool({
        name: 'tag_theme',
        arguments: {
          theme: 'test-theme',
          memoryKey: 'theme-memory',
          memoryFolder: 'memory/knowledge',
        },
      }),
    );
    assert(tagResult.success);
    assert(tagResult.ref.memoryKey === 'theme-memory');

    const traceResult = parseJsonResult(
      await client.callTool({
        name: 'trace_theme',
        arguments: { theme: 'test-theme' },
      }),
    );
    assert(traceResult.found);
    assert(traceResult.memoryCount >= 1);
  });
}

async function testListThemes() {
  await withClient(async (client) => {
    const empty = parseJsonResult(await client.callTool({ name: 'list_themes', arguments: {} }));
    assert(Array.isArray(empty.themes));

    await client.callTool({
      name: 'remember',
      arguments: { key: 'list-theme-memory', content: 'content', tags: ['test'] },
    });
    await client.callTool({
      name: 'tag_theme',
      arguments: { theme: 'listable-theme', memoryKey: 'list-theme-memory' },
    });

    const listed = parseJsonResult(await client.callTool({ name: 'list_themes', arguments: {} }));
    assert(listed.themes.includes('listable-theme'));
  });
}

async function testRefineSessionTurns() {
  const tmpSessions = fs.mkdtempSync(path.join(os.tmpdir(), 'kimi-refine-manual-'));
  const cwd = process.cwd().split(path.sep).join('/');
  const workspaceDirName = `wd_${path.basename(cwd)}_${computeWorkspaceHash(cwd)}`;
  const sessionId = 'session_refine_manual';
  const timestamp = '2026-06-24T12:00:00.000Z';
  createTempSessionWire(tmpSessions, workspaceDirName, sessionId, [
    { user: 'manual refinement', agent: 'OLD ANSWER', timestamp },
  ]);
  const previousSessionsRoot = process.env.MEMORY_SESSIONS_ROOT;
  process.env.MEMORY_SESSIONS_ROOT = tmpSessions;
  try {
    await withClient(async (client) => {
      const workspaceId = parseJsonResult(
        await client.callTool({ name: 'get_current_workspace', arguments: {} }),
      ).workspaceId as string;
      const readState = () => {
        const manager = new RefinedManager(path.join(testStoreRoot, workspaceId, 'refined'));
        try {
          return {
            hash: manager.listRefinedTurnStates(sessionId)[0]?.sourceContentHash,
            summary: manager.loadRefinedTurn(sessionId, 0)?.summary,
          };
        } finally {
          manager.close();
        }
      };

      const first = parseJsonResult(
        await client.callTool({ name: 'refine_session_turns', arguments: { sessionId } }),
      );
      assert.strictEqual(first.success, true);
      const initial = readState();
      assert(initial.hash, 'manual refinement records source provenance');

      createTempSessionWire(tmpSessions, workspaceDirName, sessionId, [
        { user: 'manual refinement', agent: 'NEW LONGER ANSWER', timestamp },
      ]);
      const second = parseJsonResult(
        await client.callTool({ name: 'refine_session_turns', arguments: { sessionId } }),
      );
      assert.strictEqual(second.success, true);
      const updated = readState();
      assert(updated.summary?.includes('NEW LONGER ANSWER'));
      assert.notStrictEqual(updated.hash, initial.hash, 'manual refinement refreshes the source hash');
    });
  } finally {
    if (previousSessionsRoot === undefined) delete process.env.MEMORY_SESSIONS_ROOT;
    else process.env.MEMORY_SESSIONS_ROOT = previousSessionsRoot;
    fs.rmSync(tmpSessions, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}

async function testRefinedManagerSQLite() {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'refined-sqlite-'));
  let manager: RefinedManager | null = null;
  try {
    manager = new RefinedManager(tmpRoot);
    const turn = {
      turnId: 1,
      timestamp: '2026-06-24T12:00:00.000Z',
      user: 'Decide on auth',
      agentText: '- Chose JWT\n- Use httpOnly cookie for refresh',
      actions: [{ name: 'git_commit' }],
    };
    const refined = manager.refineTurn(turn, 'sess-a');
    await manager.saveRefinedTurns('sess-a', [refined]);

    const loaded = manager.loadRefinedTurns('sess-a');
    assert.strictEqual(loaded.length, 1);
    assert.strictEqual(loaded[0].turnId, 1);
    assert.strictEqual(loaded[0].sessionId, 'sess-a');
    assert(loaded[0].facts.length >= 2);

    const single = manager.loadRefinedTurn('sess-a', 1);
    assert(single);
    assert.strictEqual(single.summary, refined.summary);

    assert(fs.existsSync(path.join(tmpRoot, 'refined.sqlite')));
    manager.close();
    manager = null;
  } finally {
    if (manager) manager.close();
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {
      // Windows may briefly retain the SQLite file lock after close; ignore cleanup failure.
    }
  }
}

function testRefineTurnExtraction() {
  const manager = new RefinedManager('/tmp/refined-test');
  const turn = {
    turnId: 1,
    timestamp: '2026-06-24T12:00:00.000Z',
    user: 'Please review the migration',
    agentText: [
      '## Current Focus',
      '- Migration to TypeScript',
      '- Fix package-lock.json',
      '',
      '## 已完成',
      'Completed: tsconfig setup',
      '修复了：package-lock 同步问题',
      '',
      'Next step: push to GitHub',
      'I will verify CI after the push.',
    ].join('\n'),
    actions: [{ name: 'git_push', args: { cwd: '/workspace/project' }, result: 'ok' }],
  };

  const refined = manager.refineTurn(turn, 'session-1');
  assert.strictEqual(refined.turnId, 1);
  assert.strictEqual(refined.sessionId, 'session-1');
  assert(refined.summary.includes('git_push'), 'summary should include tool names');
  assert(
    refined.facts.some((f) => f.includes('TypeScript')),
    'should extract list items as facts',
  );
  assert(
    refined.facts.some((f) => f.includes('tsconfig setup')),
    'should extract English action sentences',
  );
  assert(
    refined.facts.some((f) => f.includes('package-lock')),
    'should extract Chinese action sentences',
  );
  assert(
    refined.categories.focus && refined.categories.focus.includes('Migration to TypeScript'),
    'should categorize items under Current Focus heading',
  );
  assert(
    refined.categories.completed &&
      refined.categories.completed.some((f) => f.includes('tsconfig')),
    'should categorize items under 已完成 heading',
  );
  assert(
    refined.notes.some((n) => n.includes('verify CI')),
    'should keep short declarative fallback notes',
  );
}

async function testSearchContextEmpty() {
  await withClient(async (client) => {
    const result = parseJsonResult(
      await client.callTool({ name: 'search_context', arguments: { query: 'nonexistent-xyz' } }),
    );
    assert(Array.isArray(result.matches));
    assert(Array.isArray(result.clusters));
    assert.strictEqual(result.refinedCount, 0);
  });
}

async function testRefinedSearchDirectly() {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'refined-search-test-'));
  let manager: RefinedManager | null = null;
  try {
    manager = new RefinedManager(tmpRoot);
    const turn = {
      turnId: 1,
      timestamp: '2026-06-24T12:00:00.000Z',
      user: 'Talk about sqlite search',
      agentText: '- Implemented SQLite search for refined turns.',
      actions: [],
    };
    const refined = manager.refineTurn(turn, 'sess-search');
    await manager.saveRefinedTurns('sess-search', [refined]);

    const matches = manager.searchRefinedTurns({ query: 'sqlite search', limit: 10 });
    assert(matches.length >= 1);
    assert(matches.some((m) => m.sessionId === 'sess-search' && m.turnId === 1));
    assert(matches[0].score > 0);
  } finally {
    if (manager) manager.close();
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {
      // Windows may retain SQLite lock briefly.
    }
  }
}

async function testSearchContextUsesRefined() {
  await withClient(async (client) => {
    // Create a memory entry whose content will appear in refined turns after refinement.
    await client.callTool({
      name: 'remember',
      arguments: {
        key: 'refined-search-test',
        content: '# Refined Search Test\n\nWe implemented sqlite refined search.',
        tags: ['test'],
      },
    });

    // Refine current session turns. This session's wire exists because we are running inside it.
    const refineResult = parseJsonResult(
      await client.callTool({ name: 'refine_session_turns', arguments: {} }),
    );

    // If no current session wire is found, skip the refined-search assertion.
    if (refineResult.success && refineResult.refinedCount > 0) {
      const searchResult = parseJsonResult(
        await client.callTool({
          name: 'search_context',
          arguments: { query: 'sqlite refined search', limit: 10 },
        }),
      );
      assert(Array.isArray(searchResult.matches));
      assert(searchResult.matches.length >= 1, 'search_context should find refined turns');
      assert.strictEqual(typeof searchResult.refinedCount, 'number');
    }
  });
}

async function testConfigurableSessionsRoot() {
  const tmpSessions = fs.mkdtempSync(path.join(os.tmpdir(), 'kimi-code-sessions-test-'));
  const cwd = process.cwd().replace(/\\/g, '/');
  const hash = computeWorkspaceHash(cwd);
  const workspaceDirName = `wd_${path.basename(cwd)}_${hash}`;

  createTempSessionWire(tmpSessions, workspaceDirName, 'session_configurable', [
    {
      user: 'What is configurable sessions root?',
      agent: 'It allows MEMORY_SESSIONS_ROOT to override the default sessions path.',
      timestamp: '2026-06-24T12:00:00.000Z',
    },
  ]);

  const previousSessionsRoot = process.env.MEMORY_SESSIONS_ROOT;
  process.env.MEMORY_SESSIONS_ROOT = tmpSessions;
  try {
    await withClient(async (client) => {
      const result = parseJsonResult(
        await client.callTool({
          name: 'search_context',
          arguments: { query: 'MEMORY_SESSIONS_ROOT override' },
        }),
      );
      assert(Array.isArray(result.matches));
      assert(
        result.matches.length >= 1,
        'search_context should find turn in configurable sessions root',
      );
      assert(
        result.matches.some((m: { sessionId: string }) => m.sessionId === 'session_configurable'),
      );
    });
  } finally {
    if (previousSessionsRoot === undefined) {
      delete process.env.MEMORY_SESSIONS_ROOT;
    } else {
      process.env.MEMORY_SESSIONS_ROOT = previousSessionsRoot;
    }
    fs.rmSync(tmpSessions, { recursive: true, force: true });
  }
}

async function testClusterMaxSize() {
  const tmpSessions = fs.mkdtempSync(path.join(os.tmpdir(), 'kimi-code-cluster-test-'));
  const cwd = process.cwd().replace(/\\/g, '/');
  const hash = computeWorkspaceHash(cwd);
  const workspaceDirName = `wd_${path.basename(cwd)}_${hash}`;

  const turns: Array<{ user: string; agent: string; timestamp: string }> = [];
  for (let i = 0; i < 10; i++) {
    turns.push({
      user: i === 5 ? 'cluster keyword here' : `turn ${i}`,
      agent: `agent response ${i}`,
      timestamp: `2026-06-24T12:00:0${i}.000Z`,
    });
  }
  createTempSessionWire(tmpSessions, workspaceDirName, 'session_cluster', turns);

  const previousSessionsRoot = process.env.MEMORY_SESSIONS_ROOT;
  process.env.MEMORY_SESSIONS_ROOT = tmpSessions;
  try {
    await withClient(async (client) => {
      // Refine the target session first so search_context can build clusters from
      // its wire, instead of being hijacked by stale refined records from earlier tests.
      const refineResult = parseJsonResult(
        await client.callTool({
          name: 'refine_session_turns',
          arguments: { sessionId: 'session_cluster' },
        }),
      );
      assert(refineResult.success, 'refine_session_turns should succeed');

      const result = parseJsonResult(
        await client.callTool({
          name: 'search_context',
          arguments: { query: 'cluster keyword', max_cluster_size: 3 },
        }),
      );
      assert(Array.isArray(result.clusters));
      assert(result.clusters.length >= 1);
      for (const cluster of result.clusters) {
        assert(
          cluster.memberCount <= 3,
          `cluster size ${cluster.memberCount} exceeds max_cluster_size 3`,
        );
      }
    });
  } finally {
    if (previousSessionsRoot === undefined) {
      delete process.env.MEMORY_SESSIONS_ROOT;
    } else {
      process.env.MEMORY_SESSIONS_ROOT = previousSessionsRoot;
    }
    fs.rmSync(tmpSessions, { recursive: true, force: true });
  }
}

async function testSearchContextCompact() {
  await withClient(async (client) => {
    const result = parseJsonResult(
      await client.callTool({
        name: 'search_context',
        arguments: { query: 'nonexistent-xyz', detail: 'compact' },
      }),
    );
    assert(Array.isArray(result.matches));
    assert(Array.isArray(result.clusters));
    assert.strictEqual(result.refinedCount, 0);
    for (const cluster of result.clusters) {
      assert(!('members' in cluster), 'compact clusters should not include members array');
    }
  });
}

async function testSearchContextReturnsRefinedForMissingWire() {
  const tmpSessions = fs.mkdtempSync(path.join(os.tmpdir(), 'kimi-code-missing-sessions-'));
  const cwd = process.cwd().replace(/\\/g, '/');
  const hash = computeWorkspaceHash(cwd);
  const workspaceDirName = `wd_${path.basename(cwd)}_${hash}`;
  const sessionId = 'session_missing_wire';

  // Create a temporary wire so the server can refine it.
  const wirePath = createTempSessionWire(tmpSessions, workspaceDirName, sessionId, [
    {
      user: 'missing session turn',
      agent: 'This session has no wire file.',
      timestamp: '2026-06-24T12:00:00.000Z',
    },
  ]);

  const previousSessionsRoot = process.env.MEMORY_SESSIONS_ROOT;
  process.env.MEMORY_SESSIONS_ROOT = tmpSessions;
  try {
    await withClient(async (client) => {
      // Refine the session through the server; this writes into the server's refined DB.
      const refineResult = parseJsonResult(
        await client.callTool({ name: 'refine_session_turns', arguments: { sessionId } }),
      );
      assert(refineResult.success, 'refine_session_turns should succeed');

      // Now delete the wire file so the session is missing during search.
      fs.rmSync(wirePath, { force: true });

      const result = parseJsonResult(
        await client.callTool({
          name: 'search_context',
          arguments: { query: 'missing session turn' },
        }),
      );
      assert(Array.isArray(result.matches));
      assert(
        result.matches.some((m: { sessionId: string }) => m.sessionId === sessionId),
        'search_context should return refined match even when wire is gone',
      );
      assert(
        !result.skippedSessions.includes(sessionId),
        'missing wire should not be reported as skipped when refined data exists',
      );
      assert(
        result.matches
          .filter((m: { sessionId: string }) => m.sessionId === sessionId)
          .every((m: { source?: string }) => m.source === 'refined-only'),
        'refined fallback must be distinguishable from original wire content',
      );
    });
  } finally {
    if (previousSessionsRoot === undefined) {
      delete process.env.MEMORY_SESSIONS_ROOT;
    } else {
      process.env.MEMORY_SESSIONS_ROOT = previousSessionsRoot;
    }
    try {
      fs.rmSync(tmpSessions, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {
      // Ignore Windows lock cleanup issues.
    }
  }
}

async function testListSearchViews() {
  await withClient(async (client) => {
    const before = parseJsonResult(
      await client.callTool({ name: 'list_search_views', arguments: { limit: 100 } }),
    );
    assert(Array.isArray(before.views));
    for (const view of before.views) {
      assert(
        /^search-(?:[a-f0-9]{12}|v2-[a-f0-9]{32})$/.test(
          view.key || view.fileName.replace(/\.json$/, ''),
        ),
      );
    }

    const searched = parseJsonResult(
      await client.callTool({
        name: 'search_context',
        arguments: { query: 'query without a persisted view', save_view: false },
      }),
    );
    assert(!searched.error);
    const after = parseJsonResult(
      await client.callTool({ name: 'list_search_views', arguments: { limit: 100 } }),
    );
    assert.strictEqual(after.views.length, before.views.length);
  });
}

async function testPromptsList() {
  await withClient(async (client) => {
    const result = await client.listPrompts({});
    assert(Array.isArray(result.prompts));
    const names = result.prompts.map((p) => p.name);
    assert(names.includes('memory-decision-check'));
    assert(names.includes('memory-theme-trace'));
    assert(names.includes('memory-session-summary'));
  });
}

async function testPromptsGet() {
  await withClient(async (client) => {
    const result = await client.getPrompt({
      name: 'memory-decision-check',
      arguments: { filePath: 'src/server.ts' },
    });
    assert(Array.isArray(result.messages));
    assert.strictEqual(result.messages.length, 2);
    assert.strictEqual(result.messages[0].role, 'user');
    assert.strictEqual(result.messages[1].role, 'assistant');
    assert(
      (result.messages[0].content as { type: string; text: string }).text.includes('src/server.ts'),
    );
  });
}

async function testResourcesList() {
  await withClient(async (client) => {
    await client.callTool({
      name: 'remember',
      arguments: {
        key: 'resource-test-memory',
        folder: 'memory/knowledge',
        content: '# Resource Test\n\nUnique resource content 42.',
        tags: ['test'],
      },
    });

    const result = await client.listResources({});
    assert(Array.isArray(result.resources));
    const uris = result.resources.map((r) => r.uri);
    assert(uris.includes('memory://memory/knowledge/resource-test-memory'));
  });
}

async function testResourcesRead() {
  await withClient(async (client) => {
    await client.callTool({
      name: 'remember',
      arguments: {
        key: 'resource-read-memory',
        folder: 'memory/knowledge',
        content: '# Resource Read Test\n\nReadable content 99.',
        tags: ['test'],
      },
    });

    const result = await client.readResource({
      uri: 'memory://memory/knowledge/resource-read-memory',
    });
    assert(Array.isArray(result.contents));
    assert(result.contents.length >= 1);
    assert((result.contents[0] as { text?: string }).text?.includes('Readable content 99'));
  });
}

async function testLoadMoreContextInvalid() {
  await withClient(async (client) => {
    const result = parseJsonResult(
      await client.callTool({ name: 'load_more_context', arguments: { before_turn_id: 0 } }),
    );
    assert(result.error);
  });
}

async function testSetupIntegration() {
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'kimi-code-home-test-'));
  try {
    // Dry run should not create anything.
    const dryRunResult = await runSetup({ kimiCodeHome: tmpHome, dryRun: true });
    assert(!fs.existsSync(path.join(tmpHome, 'AGENTS.md')));
    assert(!fs.existsSync(path.join(tmpHome, 'mcp.json')));
    assert(dryRunResult.actions.every((a) => typeof a === 'string'));

    // Run setup for real.
    const setupResult = await runSetup({ kimiCodeHome: tmpHome });
    assert(setupResult.actions.some((a) => a.includes('Injected')));

    const agentsMdPath = path.join(tmpHome, 'AGENTS.md');
    const mcpJsonPath = path.join(tmpHome, 'mcp.json');
    const skillPath = path.join(tmpHome, 'skills', 'memory-manage');

    assert(fs.existsSync(agentsMdPath));
    assert(fs.existsSync(mcpJsonPath));
    assert(!fs.existsSync(skillPath));

    const agentsContent = fs.readFileSync(agentsMdPath, 'utf8');
    assert(agentsContent.includes('<!-- KIMI-MEMORY-INJECTED-START -->'));
    assert(agentsContent.includes('<!-- KIMI-MEMORY-INJECTED-END -->'));
    assert(agentsContent.includes('mcp__kimi-memory__bootstrap_workspace'));
    assert(agentsContent.includes('select_tools(names=["mcp__kimi-memory__bootstrap_workspace"])'));
    assert(agentsContent.includes('current loadable set by folding all `<tools_added>` and `<tools_removed>`'));
    assert(agentsContent.includes('only when that exact name is in the current set'));
    assert(agentsContent.includes('availability of `select_tools` alone does not make a tool loadable'));
    assert(!agentsContent.includes('latest `<tools_added>` announcement'));

    const mcpConfig = JSON.parse(fs.readFileSync(mcpJsonPath, 'utf8'));
    assert(mcpConfig.mcpServers['kimi-memory']);
    assert.strictEqual(mcpConfig.mcpServers['kimi-memory'].command, process.execPath);
    const serverArg = mcpConfig.mcpServers['kimi-memory'].args[0];
    assert(serverArg.endsWith(path.join('dist', 'server.js')));
    assert(fs.existsSync(serverArg), `server entry should point at an existing file: ${serverArg}`);
    assert.strictEqual(mcpConfig.mcpServers['kimi-memory'].deferred, true);
    assert.strictEqual(mcpConfig.mcpServers['kimi-memory'].startupTimeoutMs, 120000);

    // Re-running should update, not duplicate.
    const updateResult = await runSetup({ kimiCodeHome: tmpHome });
    assert(updateResult.actions.some((a) => a.includes('Updated')));
    const updatedAgents = fs.readFileSync(agentsMdPath, 'utf8');
    const startCount = (updatedAgents.match(/KIMI-MEMORY-INJECTED-START/g) || []).length;
    assert.strictEqual(startCount, 1, 'injected block should appear exactly once');

    // Undo removes everything the install created.
    const undoResult = await runSetup({ kimiCodeHome: tmpHome, undo: true });
    assert(undoResult.actions.some((a) => a.includes('Removed')));
    // AGENTS.md and mcp.json did not exist before the install, so the undo
    // removes them again instead of leaving an empty file behind.
    if (fs.existsSync(agentsMdPath)) {
      const undoneAgents = fs.readFileSync(agentsMdPath, 'utf8');
      assert(!undoneAgents.includes('KIMI-MEMORY-INJECTED-START'));
    }
    if (fs.existsSync(mcpJsonPath)) {
      const undoneMcp = JSON.parse(fs.readFileSync(mcpJsonPath, 'utf8'));
      assert(!undoneMcp.mcpServers || !undoneMcp.mcpServers['kimi-memory']);
    }
    assert(!fs.existsSync(skillPath));
    assert(!fs.existsSync(path.join(tmpHome, 'memory-setup', 'manifest.json')));
  } finally {
    try {
      fs.rmSync(tmpHome, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {
      // Windows may briefly lock files.
    }
  }
}

const tests = [
  testGetCurrentWorkspace,
  testRememberAndRecall,
  testRevisionConflictAndEmptyTags,
  testSearch,
  testListAndTags,
  testMoveAndDelete,
  testOrganizeMemories,
  testStartupHandshakeNotBlockedByWorkspaceLock,
  testSyncWorkspaceIndex,
  testBootstrapReportsCorruptFile,
  testTagThemeAndTrace,
  testListThemes,
  testRefineSessionTurns,
  testRefinedManagerSQLite,
  testRefineTurnExtraction,
  testSearchContextEmpty,
  testRefinedSearchDirectly,
  testSearchContextUsesRefined,
  testConfigurableSessionsRoot,
  testClusterMaxSize,
  testSearchContextCompact,
  testSearchContextReturnsRefinedForMissingWire,
  testListSearchViews,
  testPromptsList,
  testPromptsGet,
  testResourcesList,
  testResourcesRead,
  testLoadMoreContextInvalid,
  testSetupIntegration,
];

async function main() {
  try {
    for (const test of tests) {
      await test();
      console.log(`✓ ${test.name}`);
    }
    console.log('\nAll tests passed.');
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`\nTest failed: ${message}`);
    console.error(err instanceof Error ? err.stack : '');
    process.exitCode = 1;
  } finally {
    cleanup();
  }
}

main();
