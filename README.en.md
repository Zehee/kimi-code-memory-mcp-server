<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/hero-en-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/readme/hero-en-light.svg" />
    <img alt="Kimi Memory — long-term memory for Kimi Code CLI" src="./assets/readme/hero-en-light.svg" width="100%" />
  </picture>

  <p>
    <a href="./README.md">中文</a> ·
    <a href="#quickstart-in-30-seconds">Quickstart</a> ·
    <a href="#real-session">Demo</a> ·
    <a href="./docs/design-story.md">Design story</a> ·
    <a href="./docs/ARCHITECTURE.md">Architecture</a> ·
    <a href="https://github.com/Zehee/kimi-code-memory-mcp-server/issues">Issues</a>
  </p>

  <p>
    <a href="https://github.com/Zehee/kimi-code-memory-mcp-server/actions/workflows/ci.yml"><img src="https://github.com/Zehee/kimi-code-memory-mcp-server/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
    <a href="https://www.npmjs.com/package/kimi-code-memory-mcp-server"><img src="https://img.shields.io/npm/v/kimi-code-memory-mcp-server.svg?color=brightgreen" alt="npm version" /></a>
    <a href="https://github.com/Zehee/kimi-code-memory-mcp-server/stargazers"><img src="https://img.shields.io/github/stars/Zehee/kimi-code-memory-mcp-server?style=flat&label=stars" alt="GitHub stars" /></a>
    <a href="https://www.npmjs.com/package/kimi-code-memory-mcp-server"><img src="https://img.shields.io/npm/dm/kimi-code-memory-mcp-server.svg" alt="npm downloads" /></a>
    <a href="https://nodejs.org/"><img src="https://img.shields.io/node/v/kimi-code-memory-mcp-server.svg" alt="Node.js" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License: MIT" /></a>
  </p>
</div>

**Every new session, your agent starts with amnesia.**

Kimi Memory is a local stdio MCP server that gives [Kimi Code CLI](https://github.com/MoonshotAI/kimi-code) cross-session long-term memory: decisions, rules and knowledge accumulate automatically, and theme lines reconnect the story behind them — while every memory stays a **Markdown file on your own machine**, never a black-box database.

## Quickstart in 30 seconds

```bash
npm install -g kimi-code-memory-mcp-server
kimi-memory-setup
```

Restart `kimi web`. Done. On the first turn the agent calls `bootstrap_workspace` and restores this workspace's essence, memory index and recent conversation context — sessions stop resetting your context.

> Requires Node.js ≥ 22.13 (uses the built-in `node:sqlite`, no native compilation).

## Without memory vs with memory

| Every day | With Kimi Memory |
|---|---|
| First message of a new session: "What project is this?" | The session starts with essence, memory index and recent context restored |
| The same architecture decision gets discussed three times | Decisions, rules and knowledge are written once and cited with their source |
| Three weeks later you explain everything again | Theme lines turn cross-session evolution into one timeline |
| Memories sit in a vector store nobody can read | Every memory is a `.md` you can read, edit and `git diff` |
| You step on the same rake twice | The decision guard checks past decisions first and stops on conflict |

## Real session

A real Kimi Code CLI session: the user asks for two cross-session summaries — the evolution of the MCP memory server, then the E2E testing tools. The agent recalls related memories and conversation turns across sessions and synthesizes structured answers.

![Kimi Memory MCP Server demo](https://github.com/user-attachments/assets/a8947676-1487-47ed-8e0c-8d15f8662618)

## Core capabilities

Six capabilities, one goal: the agent remembers, finds it back, and can say where it came from.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/features-en-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./assets/readme/features-en-light.svg" />
  <img alt="Kimi Memory core capabilities" src="./assets/readme/features-en-light.svg" width="100%" />
</picture>

## Three-layer memory model

Not all information deserves the same write and recall path. We split memory into three layers by access frequency and lifetime.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/layers-en-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./assets/readme/layers-en-light.svg" />
  <img alt="Three-layer memory model" src="./assets/readme/layers-en-light.svg" width="100%" />
</picture>

What it looks like on disk:

```text
~/.kimi-code-memory/<workspace-id>/
├── essence/essence.md      # Persistent cognition: workspace essence (≤15 KB recommended, last 10 versions kept)
├── memory/                 # Durable knowledge base: Markdown is the source of truth
│   ├── decisions/          #   architecture and product decisions
│   ├── rules/              #   conventions and guardrails
│   ├── knowledge/          #   project knowledge
│   └── reference/          #   external references
├── refined/refined.sqlite  # Context recall: turn-level summaries (derived, rebuildable)
├── themes/                 # Theme lines: references only, no content copies
├── searches/               # Saved search views
├── trash/                  # Soft-deleted memories, restorable
└── index.json              # Metadata cache, rebuildable at any time
```

## Theme tracing: remember the story, not just the conclusion

Classic context management is **vertical**: when the window fills, old sessions are compacted and sink, and detail is lost. Real engineering work is **horizontal**: one topic is scattered across several sessions over several weeks.

Theme tracing walks that timeline and reconnects the turns and memories that belong to the same theme.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/trace-en-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./assets/readme/trace-en-light.svg" />
  <img alt="Theme tracing" src="./assets/readme/trace-en-light.svg" width="100%" />
</picture>

A real timeline in the dashboard (demo data): one theme spans three sessions, from "JWT cannot be revoked" to "move to OAuth2", with every turn and the memory it produced on the same line.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/dashboard-en-timeline-dark.webp" />
  <source media="(prefers-color-scheme: light)" srcset="./assets/readme/dashboard-en-timeline-light.webp" />
  <img alt="Theme timeline" src="./assets/readme/dashboard-en-timeline-light.webp" width="100%" />
</picture>

## Decision guard: ask history before you change code

The most valuable line of the injected protocol is the **decision guard**: before editing files, changing structure or adding dependencies, the agent queries the memory store and past conversations in parallel.

<img alt="Kimi Memory session" src="./assets/readme/terminal-en.svg" width="100%" />

- **Consistent hit** → cite the source (`> 来源：memory/decisions/xxx`) and continue;
- **Conflicting hit** → stop, report the conflict, let you decide;
- **No hit but important** → ask whether to record it as a new decision.

## Memory is yours: Markdown first

Every memory is judged and structured before it is written as Markdown with YAML frontmatter. Read it, edit it, search it, `git diff` it — or hand it to any model that reads text.

```markdown
---
key: 'auth-jwt-to-oauth2'
title: 'Move Auth from JWT to OAuth2'
tags: [decision, auth, oauth2]
createdAt: '2026-12-09T10:00:00.000Z'
updatedAt: '2026-12-09T10:12:00.000Z'
---

# Move Auth from JWT to OAuth2

## Decision
Replace self-signed JWT with the OAuth2 authorization code flow plus short-lived sessions.

## Rationale
- Third-party login cannot be carried by JWT
- Sessions can be revoked immediately
- Auditing requires traceable token issuance

> 来源：memory/decisions/auth-jwt-to-oauth2
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/dashboard-en-memories-dark.webp" />
  <source media="(prefers-color-scheme: light)" srcset="./assets/readme/dashboard-en-memories-light.webp" />
  <img alt="Browsing memories in the dashboard" src="./assets/readme/dashboard-en-memories-light.webp" width="100%" />
</picture>

## Visual dashboard

The dashboard is a local service bound to the **loopback interface only**. Browse memories, edit the essence, replay theme timelines and manage search views, in Chinese or English, light or dark.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/dashboard-en-overview-dark.webp" />
  <source media="(prefers-color-scheme: light)" srcset="./assets/readme/dashboard-en-overview-light.webp" />
  <img alt="Kimi Memory dashboard" src="./assets/readme/dashboard-en-overview-light.webp" width="100%" />
</picture>

```bash
kimi-memory-vis                 # run it standalone
kimi-memory-vis --port 59000    # custom port; --no-open and --workspace are supported too
```

Your agent can also call `open_memory_dashboard`. To have the dashboard open automatically with the MCP server, set `KIMI_MEMORY_AUTO_VIS=1` (off by default, because it exposes workspace memory).

Security boundaries:

- every `/api/*` read and write requires bearer authentication with Host/Origin validation (DNS-rebinding and cross-site protection);
- the token reaches the browser only through the URL fragment (never in a request log); the page moves it into `sessionStorage` and strips the fragment immediately;
- the token lives only in a per-workspace runtime file (`0600`) that sibling MCP processes use for authenticated reuse;
- one instance per workspace: several MCP processes for the same workspace share a single dashboard and a single browser window.

## Why not a vector database

| | Vector-store memory | Session-summary memory | **Kimi Memory** |
|---|---|---|---|
| Storage | opaque embeddings | one auto-generated summary | your own Markdown files |
| Why was this recalled? | a similarity score | no explanation | path + tags + keywords + source citation |
| Write cost | embedding calls | LLM summarization | **zero tokens**: refinement is local and deterministic, no LLM call |
| Extra dependencies | a vector store or cloud service | none | none (filesystem + `node:sqlite`) |
| Cross-session themes | no | no | theme lines |
| Audit and correction | hard | hard | `git diff`, direct edits, restorable soft delete |

For a coding agent, the most valuable memories are usually **exact decisions, explicit rules and known project facts**. Retrieving those by path + tags + keywords + theme links is more deterministic and more explainable than semantic similarity. So the default path is deliberately lightweight, with optional embedding / LLM plugins left open (see the roadmap).

The full trade-offs are in [`docs/design-story.md`](./docs/design-story.md) and [`docs/0.agent-memory-market-research.md`](./docs/0.agent-memory-market-research.md).

## Engineering guarantees

Memory has to be trusted for months, so the foundation matters more than the features:

| Guarantee | How |
|---|---|
| **No lost writes** | unique temp file + `fsync` + `rename` |
| **No write races** | cross-process workspace lock: lease + heartbeat + stale-owner reclaim |
| **Crash recoverable** | write journal (prepared / committed) replayed or rolled back at startup |
| **Never clobbers your edits** | optimistic concurrency via `expectedRevision` / `expectedContentHash` |
| **Deletions are reversible** | soft delete into `trash/`, `restore_memory` brings it back with id and revision |
| **A broken index is fine** | Markdown is the source of truth; `sync_workspace_index` rebuilds the cache |
| **The dashboard stays private** | loopback bind + bearer + Host/Origin checks + one-shot fragment token |
| **Operable** | `--doctor`, `--export-data`, `--backup-data`, `--prune-data` |

## Install and upgrade

A standard install is the two commands at the top. Below: upgrades, advanced configuration and troubleshooting.

### Upgrading

```bash
npm install -g kimi-code-memory-mcp-server@latest
kimi-memory-setup --force
```

Restart `kimi web` or the CLI afterwards so the running MCP instance loads the new version.

<details>
<summary>Automatic setup details and source installation</summary>

`kimi-memory-setup` detects `~/.kimi-code`, injects the `AGENTS.md` memory protocol, and registers the `kimi-memory` server in `mcp.json`. The legacy `memory-manage` skill directory installed by older versions is removed on upgrade when the manifest proves this tool owns it (user-modified copies are kept).

The installation is **reversible**: every step backs up the original file first and records the written content, whether the target existed before, and the backup location in `~/.kimi-code/memory-setup/manifest.json`. If any step fails, the whole installation is rolled back to its previous state.

```bash
# Preview changes without writing files
kimi-memory-setup --dry-run

# Remove the injected configuration (only content this tool wrote and that was not changed afterwards)
kimi-memory-setup --undo

# Delete the installation backups
kimi-memory-setup --purge-backups

# Run through npx without a global install
npx -p kimi-code-memory-mcp-server kimi-memory-setup
```

If a target this tool would modify already contains content it does not own (for example an existing `kimi-memory` entry in `mcp.json`), installation stops and reports the conflict instead of overwriting it. Use `--force` to overwrite explicitly; the original content is backed up first either way. The tool no longer installs or manages skills, so a skill directory you created yourself is left untouched.

Protocol injection can be enabled per project: `kimi-memory-setup --scope workspace` writes the memory protocol into the current project's own `AGENTS.md` (committable to version control) without touching other projects; `--scope workspace --undo` removes only that block.

Build from source:

```bash
git clone https://github.com/Zehee/kimi-code-memory-mcp-server.git
cd kimi-code-memory-mcp-server
npm install
npm run build
```

</details>

<details>
<summary>Workspace data maintenance (operates on the store of the current directory)</summary>

```bash
# Health check: dry-run migration report (missing ids, legacy refs, orphans,
# corrupt files) — changes nothing
kimi-memory-setup --doctor

# Export authoritative data (memory/notes/essence/themes/searches/index)
kimi-memory-setup --export-data <dir>

# Snapshot into <store>/backups/<timestamp>/, keeping the last 5 by default
kimi-memory-setup --backup-data --keep 5

# Retention pruning of trash / essence history / journal (default 30 days)
kimi-memory-setup --prune-data --older-than 30

# Remove this tool's derived data (themes, search views, refined SQLite,
# history, trash, runtime files)
kimi-memory-setup --purge-derived-data
```

Destructive maintenance commands run under the workspace lock; the host-owned `wire.jsonl` files are never touched and their count appears in the reports.

</details>

<details>
<summary>Configure Kimi Code CLI manually</summary>

Edit `~/.kimi-code/mcp.json`. To run through `npx`:

```json
{
  "mcpServers": {
    "kimi-memory": {
      "command": "npx",
      "args": ["-y", "kimi-code-memory-mcp-server"],
      "enabled": true,
      "deferred": true,
      "startupTimeoutMs": 120000
    }
  }
}
```

For a global install or source build, set `command` to `node` and `args` to the absolute path of the corresponding `dist/server.js`:

```json
{
  "mcpServers": {
    "kimi-memory": {
      "command": "node",
      "args": ["/absolute/path/to/kimi-code-memory-mcp-server/dist/server.js"],
      "enabled": true,
      "deferred": true,
      "startupTimeoutMs": 120000
    }
  }
}
```

> **Native Windows binary**: if a bare `node` / `npx` fails with `spawn ... ENOENT`, set `command` to the executable's absolute path. `kimi-memory-setup` generates absolute paths automatically and is the recommended option.

Keep the server name **`kimi-memory`**, because the injected rules call tools as `mcp__kimi-memory__*`. Hosts expose every MCP tool as `mcp__<server>__<tool>`; this prefix prevents collisions with built-in tools or other MCP servers that use generic names (`search`, `delete`, `move`, etc.), and the injected protocol uses fully qualified names for key calls. Tool descriptions also start with domain anchors (memory, conversation, theme) for reliable selection. With `deferred: true`, hosts that support dynamic tools use `select_tools` to load full schemas after tool names are disclosed through `tools_added`; the protocol loads only disclosed exact names, and tools from a slow server may arrive after the first-turn discovery window. Hosts without dynamic loading ignore this field and inject baseline tools directly. Restart Kimi Code CLI after changing the configuration.

</details>

<details>
<summary>Troubleshooting</summary>

- **`spawn npx ENOENT` / `spawn node ENOENT`**: use absolute paths for Node and `dist/server.js`, or run `kimi-memory-setup --force`.
- **Configuration changes do not take effect after `/new`**: a failed connection is cached by the current process; restart `kimi web` or the CLI.
- **`bootstrap_workspace` is missing on the first turn, or `select_tools` reports `Unknown tool`**: rerun `kimi-memory-setup` to update the dynamic-loading protocol, then restart the CLI. The updated protocol folds all `tools_added` / `tools_removed` announcements in order and loads only exact names in the current loadable set. If tools are frequently missing on the first turn, set `startup_wait_ms = 10000` (or higher as needed) under `[mcp]` in `~/.kimi-code/config.toml` to extend initial discovery. `startupTimeoutMs` is the per-server connection timeout and does not extend this discovery window.
- **First conversation reports `MCP server "kimi-memory" failed: Timed out after 30000ms`**: the current version completes the MCP handshake before startup recovery, so a large workspace or lock wait no longer delays initialization; also rerun `kimi-memory-setup` (or add `startupTimeoutMs: 120000` to `mcp.json`) and restart the CLI.
- **MCP becomes unavailable after switching workspaces**: upgrade to 0.4.1+ and restart; older versions had a dashboard port race.
- **Several dashboard windows open at startup**: upgrade to 0.5.1+ and restart; each workspace now keeps a single dashboard instance, reused by all MCP processes, with only one browser window.
- **Connection logs**: `~/.kimi-code/logs/kimi-code.log`.

</details>

<details>
<summary>Install the AGENTS.md startup hook manually</summary>

Automatic setup already performs this step. For a manual installation:

```bash
cp assets/user-agents.md ~/.kimi-code/AGENTS.md
```

`assets/user-agents.md` is the memory protocol template (it is what `kimi-memory-setup` injects into the marked block of `AGENTS.md`); the repository root `AGENTS.md` holds the development conventions of this repository and must not be copied into a user directory. Tool intent hints and parameter conventions live in each tool's description, so no separate skill is needed. Keep the MCP server name `kimi-memory` and keep `AGENTS.md` focused on memory-related conventions.

</details>

## Reference

<details>
<summary>Tools, prompts and resources (24 tools)</summary>

| Tool | Purpose |
|------|---------|
| `remember` / `recall` / `delete` / `move` / `restore_memory` | Write, read, delete, move and restore memories |
| `search` / `list` / `list_tags` | Search and list memories or tags |
| `organize_memories` / `rollback_essence` / `sync_workspace_index` | Distill the workspace essence, roll it back, rebuild the index |
| `bootstrap_workspace` / `load_more_context` | Restore the workspace and earlier context |
| `get_current_workspace` | Show the current workspace ID, cwd and store path |
| `search_context` / `load_turn_context` | Search across sessions and load specific turns |
| `tag_theme` / `trace_theme` / `list_themes` / `delete_theme` | Manage and trace themes |
| `list_search_views` / `delete_search_view` | Manage saved search views |
| `refine_session_turns` | Generate turn-level summaries |
| `open_memory_dashboard` | Open the visual dashboard |

| Prompt | Purpose |
|--------|---------|
| `memory-decision-check` | Check related decisions before changing files |
| `memory-theme-trace` | Trace a theme's evolution across sessions |
| `memory-session-summary` | Summarize the current session and suggest themes |

| Resource URI | Purpose |
|--------------|---------|
| `memory://<folder>/<key>` | Read a Markdown memory |
| `theme://<theme>` | Read a theme association summary |
| `essence://essence` | Read the workspace essence |

</details>

<details>
<summary>Storage layout and environment variables</summary>

Data is stored under `~/.kimi-code-memory/<workspace-id>/` by default:

```text
workspace-a1b2c3d4/
├── index.json              # Rebuildable metadata cache
├── memory/                 # decisions / knowledge / rules / reference
├── essence/essence.md      # Workspace essence (recommended ≤15 KB; history/ keeps the last 10 versions)
├── notes/                  # Scratch notes
├── themes/                 # Theme-to-turn/memory references
├── searches/               # Saved search views
├── trash/                  # Deleted memories (restorable via restore_memory)
├── refined/refined.sqlite  # Turn-level summaries
└── runtime/                # Dashboard runtime file (holds the access token, 0600)
```

| Variable | Purpose |
|----------|---------|
| `MEMORY_STORE_ROOT` | Override the default storage root. |
| `MEMORY_SESSIONS_ROOT` | Override the default `~/.kimi-code/sessions` path. |
| `KIMI_CODE_HOME` | Read sessions from `<KIMI_CODE_HOME>/sessions`. |
| `KIMI_MEMORY_AUTO_VIS` | Whether to start the dashboard with the MCP server; disabled by default, set to `1`/`true` to enable. |
| `KIMI_MEMORY_VIS_PORT` | Starting dashboard port, default `58628`; occupied ports are skipped automatically. |
| `KIMI_MEMORY_VIS_HOST` | Dashboard bind address, default `127.0.0.1`; loopback only. |
| `KIMI_MEMORY_MAX_SCAN_BYTES` | Wire scan byte budget per search (default 32 MiB; over-budget scans return partial results). |
| `KIMI_MEMORY_REDACT_PATTERNS` | Newline-separated regexes applied best-effort before refined turns are persisted (no guarantee that every secret is removed). |
| `KIMI_MEMORY_BG_INDEX` | Background incremental refinement toggle, enabled by default; set to `0` to disable (e.g. in tests). |
| `KIMI_MEMORY_FAULT` | Test-only fault injection (`point:action` list); never set in production. |

Data boundary: the server does not open sensitive files such as `.env` or SSH private keys by itself; it reads the memory store, the session `wire.jsonl` and the configuration files it owns. Conversation content is still processed — user and assistant text as well as tool arguments and tool results are parsed into turn summaries — so a secret that appeared in a conversation can end up in the local summaries, the saved search views and the tool results. Treat the memory directory as sensitive data.

</details>

## FAQ

**Where does memory live? Is anything uploaded?**
Only on this machine, under `~/.kimi-code-memory/<workspace-id>/`. No network, no cloud service.

**Do I need a vector store, embeddings or extra LLM calls?**
No. Turn refinement is local and deterministic — zero token cost — and retrieval uses keywords, tags and theme references.

**Do multiple projects share memory?**
No. Every workspace gets its own store, index and dashboard instance.

**Can I recover a deleted memory?**
Yes. `delete` is a soft delete into `trash/`; `restore_memory` brings it back with its id and revision, and reactivates theme references.

**What happens if I edit a `.md` file by hand?**
The next index reconciliation detects the external change and refreshes the cache. Tool writes are additionally protected by revision / contentHash optimistic concurrency, so your edits are never silently overwritten.

**What is left behind on uninstall?**
`kimi-memory-setup --undo` removes only content this tool wrote and that was not changed afterwards; `--purge-derived-data` removes themes, search views, the refined store, history, trash and runtime files, and reports how many host session files were left untouched.

**Does it only work with Kimi Code CLI?**
Cross-session context recovery reads Kimi Code's `wire.jsonl`, so that part is Kimi-specific. The memories themselves are plain Markdown and usable by any model that reads text.

## Roadmap

- [x] Modular source structure, ESLint + Prettier
- [x] Three-layer memory, theme tracing, decision guard
- [x] Visual dashboard (auth, Chinese/English, light/dark)
- [x] Core test coverage for context and theme tools
- [ ] Optional local embedding search
- [ ] Optional LLM-based turn refinement
- [ ] Pluggable wire format adapters
- [ ] Memory usage benchmarks

## Development

```bash
git clone https://github.com/Zehee/kimi-code-memory-mcp-server.git
cd kimi-code-memory-mcp-server
npm install
npm run typecheck
npm run lint
npm run test:unit
npm test
npm run build
```

The vector assets in this README are generated by `node scripts/readme-assets.mjs` (logo, hero, feature grid, three-layer model, theme timeline, terminal mock). Re-run it after changing the copy.

See [`docs/CONTRIBUTING.md`](./docs/CONTRIBUTING.md) for contribution guidelines.

<details>
<summary>Project structure</summary>

```text
src/
├── server.ts              # MCP server entry
├── config.ts              # defaults and paths
├── setup-cli.ts           # kimi-memory-setup auto-configuration CLI
├── vis-cli.ts             # kimi-memory-vis dashboard CLI
├── theme-manager.ts       # theme storage
├── refined-manager.ts     # refined turn storage (node:sqlite)
├── dao/                   # index.json DAO (3-kv) & Markdown file operations
├── context/               # wire.jsonl parsing & context recovery
├── refine/                # turn refinement: extractor, store, adapter
├── tools/                 # tool schemas & dispatch (memory/context/theme/system)
├── prompts/               # MCP prompts
├── resources/             # MCP resources
├── vis/                   # dashboard: Hono API, auto-start, static frontend
└── utils/                 # frontmatter, search, paths, validation, lock, journal, ...
```

</details>

## Related documents

- [`docs/design-story.md`](./docs/design-story.md) — why not a vector or graph database, and where the three-layer model came from
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — system design and data flow
- [`docs/three-layer-memory-model.md`](./docs/three-layer-memory-model.md) — the theoretical memory model behind this server
- [`docs/search-logic.md`](./docs/search-logic.md) — how `search` and `search_context` work
- [`docs/0.agent-memory-market-research.md`](./docs/0.agent-memory-market-research.md) — survey of mainstream memory systems
- [`docs/CONTRIBUTING.md`](./docs/CONTRIBUTING.md) — how to contribute

## License

MIT
