import assert from 'assert';
import { MemoryIndexTreeRenderer, type TreeNode } from '../../../src/dao/memory-tree-renderer.js';

function makeRoot(): TreeNode {
  const root: TreeNode = {
    name: 'memory',
    comment: '项目记忆根目录',
    children: new Map(),
    files: [
      {
        key: 'root-note',
        title: 'Root Note',
        tags: ['knowledge'],
        updatedAt: '2026-01-01T00:00:00.000Z',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
  };
  const decisions: TreeNode = {
    name: 'decisions',
    comment: '关键决策',
    children: new Map(),
    files: [
      {
        key: 'ipc-spec',
        title: 'IPC 接口规范',
        tags: ['decision'],
        updatedAt: '2026-01-02T00:00:00.000Z',
        createdAt: '2026-01-02T00:00:00.000Z',
      },
      {
        key: 'persistence-design',
        title: '持久化设计',
        tags: ['decision'],
        updatedAt: '2026-03-01T00:00:00.000Z',
        createdAt: '2026-03-01T00:00:00.000Z',
      },
    ],
  };
  const nested: TreeNode = {
    name: 'nested',
    comment: '',
    children: new Map(),
    files: [
      {
        key: 'deep',
        title: 'Deep',
        tags: [],
        updatedAt: '2026-02-01T00:00:00.000Z',
        createdAt: '2026-02-01T00:00:00.000Z',
      },
    ],
  };
  decisions.children.set('nested', nested);
  const rules: TreeNode = {
    name: 'rules',
    comment: '',
    children: new Map(),
    files: [
      {
        key: 'coding-style',
        title: '编码规范',
        tags: ['rule'],
        updatedAt: '2026-01-03T00:00:00.000Z',
        createdAt: '2026-01-03T00:00:00.000Z',
      },
    ],
  };
  root.children.set('rules', rules);
  root.children.set('decisions', decisions);
  return root;
}

export default async function runTests(): Promise<void> {
  const renderer = new MemoryIndexTreeRenderer();
  const output = renderer.render(makeRoot(), 2);
  const lines = output.split('\n');

  assert.strictEqual(lines[0], 'memory/ — 项目记忆根目录');
  assert(!/[├└│]/.test(output), 'box-drawing tree glyphs must not be emitted');
  assert.deepStrictEqual(lines.slice(1, 8), [
    '  decisions/ — 关键决策',
    '    nested/',
    '      - deep — Deep [new]',
    '    - ipc-spec — IPC 接口规范 [decision]',
    '    - persistence-design — 持久化设计 [decision] [new]',
    '  rules/',
    '    - coding-style — 编码规范 [rule]',
  ]);
  assert.strictEqual(lines[8], '  - root-note — Root Note [knowledge]');

  const noRecent = renderer.render(makeRoot(), 0);
  assert(!noRecent.includes('[new]'), 'recentLimit=0 marks nothing as new');

  const empty = renderer.render(
    { name: 'memory', comment: '', children: new Map(), files: [] },
    5,
  );
  assert.strictEqual(empty, 'memory/');
}
