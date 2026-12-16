/**
 * Theme tracing tools: tag_theme, trace_theme, list_themes, refine_session_turns.
 */

import fs from 'fs';
import path from 'path';
import type { Ctx, DeleteThemeArgs, RefineSessionTurnsArgs, TagThemeArgs, TraceThemeArgs } from '../types.js';
import type { ToolDefinition } from './types.js';
import { adaptHandler } from './types.js';
import { sanitizeFolder, sanitizeKey, toTitle } from '../utils/validation.js';
import { toolResult } from '../utils/tools.js';
import { safeParseFile } from '../utils/file-helpers.js';
import { findAllWorkspaceSessions, parseWireFile } from '../context/wire-context.js';
import { refineWireTurn } from '../background/refine-batch.js';

export function createThemeTools(ctx: Ctx): ToolDefinition[] {
  const { storeRoot, themeManager, memoryStore } = ctx;

  async function handleTagTheme(args: TagThemeArgs) {
    const theme = args.theme;
    if (!theme || typeof theme !== 'string') {
      return toolResult({ success: false, error: 'Missing or invalid "theme"' }, true);
    }

    const ref: {
      sessionId?: string;
      turnId?: number;
      memoryKey?: string;
      folder?: string;
      title?: string;
      memoryId?: string;
      revision?: number;
      contentHash?: string;
    } = {};
    if (args.sessionId && typeof args.turnId === 'number') {
      const allSessions = findAllWorkspaceSessions();
      const session = allSessions.find((s) => s.sessionId === args.sessionId);
      if (!session) {
        return toolResult({ success: false, error: 'Session not found' }, true);
      }
      const { turns } = await parseWireFile(session.wire);
      const turnExists = turns.some((t) => String(t.turnId) === String(args.turnId));
      if (!turnExists) {
        return toolResult({ success: false, error: 'Turn not found' }, true);
      }
      ref.sessionId = args.sessionId;
      ref.turnId = args.turnId;
    }
    if (args.memoryKey) {
      const memoryFolderRaw = typeof args.memoryFolder === 'string' ? args.memoryFolder : 'memory';
      const memoryFolder = sanitizeFolder(memoryFolderRaw);
      if (!memoryFolder) {
        return toolResult({ success: false, error: 'Invalid memoryFolder path' }, true);
      }
      const sanitizedMemoryKey = sanitizeKey(args.memoryKey);
      const detail = memoryStore.readDetailed(memoryFolder, args.memoryKey);
      const memoryFilePath =
        detail.filePath ?? path.join(storeRoot, memoryFolder, `${sanitizedMemoryKey}.md`);
      if (!fs.existsSync(memoryFilePath)) {
        return toolResult({ success: false, error: 'Memory not found' }, true);
      }
      const parsedTitle =
        detail.memory?.title ?? safeParseFile(memoryFilePath)?.frontmatter?.title;
      ref.memoryKey = sanitizedMemoryKey;
      ref.folder = memoryFolder;
      ref.title =
        typeof args.memoryTitle === 'string'
          ? args.memoryTitle
          : String(parsedTitle || toTitle(sanitizedMemoryKey));
      // Keep the stable identity so the reference survives a move or rename.
      if (detail.memory?.id) ref.memoryId = detail.memory.id;
      if (detail.memory?.revision !== undefined) ref.revision = detail.memory.revision;
      if (detail.memory?.contentHash) ref.contentHash = detail.memory.contentHash;
    }

    if (!ref.sessionId && !ref.memoryKey) {
      return toolResult(
        { success: false, error: 'Provide either sessionId+turnId or memoryKey' },
        true,
      );
    }

    await themeManager.addThemeAssociation(theme, ref);
    return toolResult({ success: true, theme: sanitizeKey(theme), ref });
  }

  async function handleTraceTheme(args: TraceThemeArgs) {
    const theme = args.theme;
    if (!theme || typeof theme !== 'string') {
      return toolResult({ found: false, error: 'Missing or invalid "theme"' }, true);
    }

    const association = themeManager.loadTheme(theme);
    if (!association) {
      return toolResult({ found: false, theme });
    }

    association.turns.sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
    );
    association.memories.sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
    );

    const includeContent = args.includeTurnContent === true;
    const result = {
      found: true,
      theme: association.theme,
      displayName: association.displayName || association.theme,
      createdAt: association.createdAt,
      updatedAt: association.updatedAt,
      turnCount: association.turns.length,
      memoryCount: association.memories.length,
      turns: association.turns,
      memories: association.memories,
    };

    if (includeContent && association.turns.length > 0) {
      const loadedTurns = [];
      const allSessions = findAllWorkspaceSessions();
      const sessionById = new Map(allSessions.map((s) => [s.sessionId, s]));

      for (const ref of association.turns) {
        if (!ref.sessionId || ref.turnId === undefined) continue;
        try {
          const refinedTurns = ctx.refinedManager.loadRefinedTurns(ref.sessionId);
          const refined = refinedTurns.find((t) => String(t.turnId) === String(ref.turnId));

          const session = sessionById.get(ref.sessionId);
          let fullTurn = null;
          if (session) {
            const { turns } = await parseWireFile(session.wire);
            fullTurn = turns.find((t) => String(t.turnId) === String(ref.turnId));
          }

          loadedTurns.push({
            ...ref,
            refined: refined || null,
            content: fullTurn
              ? {
                  user: fullTurn.user,
                  agent: fullTurn.agentText || (fullTurn as { agent?: string }).agent,
                  timestamp: fullTurn.timestamp,
                  actions: fullTurn.actions,
                }
              : null,
          });
        } catch (err) {
          loadedTurns.push({
            ...ref,
            content: null,
            refined: null,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
      result.turns = loadedTurns;
    }

    return toolResult(result);
  }

  function handleListThemes() {
    return toolResult({ themes: themeManager.listThemes() });
  }

  function handleDeleteTheme(args: DeleteThemeArgs) {
    const theme = typeof args.theme === 'string' ? args.theme.trim() : '';
    if (!theme) {
      return toolResult({ success: false, error: 'Missing or invalid "theme"' }, true);
    }
    const deleted = themeManager.deleteTheme(theme);
    if (!deleted) {
      return toolResult({ success: false, error: 'Theme not found' }, true);
    }
    return toolResult({ success: true, theme });
  }

  async function handleRefineSessionTurns(args: RefineSessionTurnsArgs) {
    let session = null;
    const requestedSessionId = args.sessionId || args.session_id;
    if (requestedSessionId) {
      const allSessions = findAllWorkspaceSessions();
      session = allSessions.find((s) => s.sessionId === requestedSessionId);
      if (!session) {
        return toolResult({ success: false, error: 'Session not found' }, true);
      }
    }
    if (!session) {
      const { getCurrentSessionWirePath } = await import('../context/wire-context.js');
      session = getCurrentSessionWirePath();
    }
    if (!session) {
      return toolResult({ success: false, error: 'No session wire found' }, true);
    }

    const { turns } = await parseWireFile(session.wire);

    let targetTurnIds = null;
    if (Array.isArray(args.turnIds) && args.turnIds.length > 0) {
      targetTurnIds = new Set(args.turnIds.map((id) => parseInt(String(id), 10)));
    }

    let targetTurns = turns;
    if (targetTurnIds) {
      targetTurns = turns.filter((t) => targetTurnIds.has(parseInt(t.turnId, 10)));
    }

    const limit = typeof args.limit === 'number' ? Math.max(0, Math.floor(args.limit)) : null;
    if (limit !== null && targetTurns.length > limit) {
      targetTurns = limit === 0 ? [] : targetTurns.slice(-limit);
    }

    const stats = fs.statSync(session.wire, { bigint: true });
    const source = { size: Number(stats.size), mtimeNs: stats.mtimeNs.toString() };
    const refinedTurns = targetTurns.map((turn) =>
      refineWireTurn(ctx.refinedManager, turn, session.sessionId, source),
    );
    await ctx.refinedManager.saveRefinedTurns(session.sessionId, refinedTurns);

    return toolResult({
      success: true,
      sessionId: session.sessionId,
      refinedCount: refinedTurns.length,
      outputPath: ctx.refinedManager.getDbPath(),
      sample: refinedTurns.slice(0, 2),
    });
  }

  const tools: ToolDefinition[] = [
    {
      name: 'tag_theme',
      description:
        'Attach conversation turns (sessionId+turnId) and/or memory entries (memoryKey) to a theme — at least one required. Themes are semantic groups, not keyword tags: analyze content and attach only what genuinely belongs; never match by keywords alone. Creates missing themes; deduplicates existing associations.',
      inputSchema: {
        type: 'object',
        properties: {
          theme: { type: 'string', description: 'Theme identifier (semantic group).' },
          sessionId: {
            type: 'string',
            description: 'Turn reference: session id (requires turnId).',
          },
          turnId: { type: 'number', description: 'Turn reference: turn id (requires sessionId).' },
          memoryKey: { type: 'string', description: 'Memory key to attach.' },
          memoryFolder: { type: 'string', description: 'Memory folder (default: memory).' },
          memoryTitle: { type: 'string', description: 'Optional display title for the memory reference.' },
        },
        required: ['theme'],
      },
      handler: adaptHandler(handleTagTheme),
    },
    {
      name: 'trace_theme',
      description:
        'Trace a theme timeline: returns associated turns and memories sorted by time. Use when the user wants to see how a topic evolved across sessions.',
      inputSchema: {
        type: 'object',
        properties: {
          theme: { type: 'string', description: 'Theme identifier.' },
          includeTurnContent: {
            type: 'boolean',
            description:
              'If true, also load full turn content and refined summary from conversation history (default: false).',
          },
        },
        required: ['theme'],
      },
      handler: adaptHandler(handleTraceTheme),
    },
    {
      name: 'list_themes',
      description:
        'List all theme identifiers in the current workspace. Use when the user wants to see existing themes.',
      inputSchema: { type: 'object', properties: {} },
      handler: adaptHandler(handleListThemes),
    },
    {
      name: 'delete_theme',
      description:
        'Delete a theme association file; referenced turns and memories are not deleted. Use when the user wants to remove a theme.',
      inputSchema: {
        type: 'object',
        properties: {
          theme: { type: 'string', description: 'Theme identifier to delete.' },
        },
        required: ['theme'],
      },
      handler: adaptHandler(handleDeleteTheme),
    },
    {
      name: 'refine_session_turns',
      description:
        'Generate refined turn summaries for a session (stored in refined.sqlite). Usually unnecessary: mcp__kimi-memory__search_context auto-refines matches and the background indexer refines lazily.',
      inputSchema: {
        type: 'object',
        properties: {
          sessionId: {
            type: 'string',
            description: 'Session identifier (default: current session).',
          },
          session_id: { type: 'string', description: 'Alias for sessionId.' },
          turnIds: {
            type: 'array',
            items: { type: 'number' },
            description: 'Optional turn ids to refine.',
          },
          limit: {
            type: 'number',
            description: 'Refine only the most recent N turns.',
          },
        },
      },
      handler: adaptHandler(handleRefineSessionTurns),
    },
  ];

  return tools;
}
