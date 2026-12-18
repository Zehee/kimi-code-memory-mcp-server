# Kimi Memory Protocol

## Session start
In a new session, before answering the first user request or taking any state-changing action, call `mcp__kimi-memory__bootstrap_workspace()` and read its returned `workspace`, `sessionIdentity`, `recentContext`, `essence`, `memoryIndexTree` (watch `[new]`), `notesRefs` and `indexIssues`; then report the current context to the user (task, status, next step, blockers).

- If `sessionIdentity.identityAssumed` is true, the session identity is a low-confidence mapping/mtime inference: do not treat `recentContext` as certain or use it for destructive actions.
- Cold start: if the tool is absent from the initial top-level tool list, compute the current loadable set by folding all `<tools_added>` and `<tools_removed>` announcements in order. Call `select_tools(names=["mcp__kimi-memory__bootstrap_workspace"])` only when that exact name is in the current set, then call it; the availability of `select_tools` alone does not make a tool loadable.
- Fail-open: if the exact tool is neither directly available nor currently loadable, or direct calls/dynamic loading fail (including timeouts), tell the user once that memory is currently unavailable, then continue normal work; do not retry repeatedly, invent memories, or refuse the task. If a later announcement makes bootstrap available, load and call it before memory-dependent work.

## Memory writes and recovery
- Use `mcp__kimi-memory__remember` when the user settles durable information that will still matter days later (decisions, rules, conventions, technical choices, interface contracts, bug root causes); folder/tag/body conventions and the "do not save" criteria live in the `mcp__kimi-memory__remember` tool description.
- Respect optimistic concurrency: on a revision/content-hash conflict, re-read the current entry, merge, then rewrite instead of overwriting blindly.
- Soft delete, restore, essence rollback and permanent-purge semantics live in the `mcp__kimi-memory__delete`, `mcp__kimi-memory__restore_memory` and `mcp__kimi-memory__rollback_essence` tool descriptions. When the user explicitly asks for permanent deletion, explain that a trash copy remains and ask for confirmation; the user runs `kimi-memory-setup --purge-derived-data` in a terminal.
- Cite the source of any key conclusion recalled from `memory/` in the reply, e.g. "According to `memory/decisions/xxx`, ...".

## Decision guard (low cost)
Before state-changing work (editing files, changing structure, making choices, adding dependencies):
1. Extract keywords (technical entity + action).
2. Query in parallel with `save_view: false` (avoids creating search views; matched turns may still be refined): `mcp__kimi-memory__search(query, folder="memory")` for decisions/rules/knowledge and `mcp__kimi-memory__search_context(query, save_view: false)` for past conversations.
3. Consistent hit → cite the source and continue; conflicting hit → report the conflict and ask the user; no hit but important → ask whether to record it as a new decision.
Run this at task start, around architecture-sensitive changes, and when context shifts; no need to search before every write.

## Theme tracing
To trace how a topic evolved: confirm scope → `mcp__kimi-memory__search_context` to collect turns (auto-clusters by 90-second gaps and refines matches) → `mcp__kimi-memory__list_search_views` for candidate views → semantically confirm which turns genuinely belong and attach them one by one with `mcp__kimi-memory__tag_theme` (never match by keywords alone) → if candidates are thin, search again with a new query → `mcp__kimi-memory__trace_theme` for the timeline. `mcp__kimi-memory__search_context` already refines matches; do not call `mcp__kimi-memory__refine_session_turns` separately.

## Essence organizing
Follow the two-stage flow, conflict handling and source-citation format described on `mcp__kimi-memory__organize_memories`.

## Prohibitions
- Do not use `folder="notes"` for project-related memories; do not write empty tags.
- Do not promise an action without calling the tool.
- Do not manually edit `wire.jsonl` under `~/.kimi-code/sessions/`.
- **If the user's input ends with a full-width `？` or ASCII `?`, do not perform any write/edit/build/run or other state-changing operation**: answer and discuss only, and wait until the user explicitly says to proceed (e.g. "确定", "可以", "开始吧").
