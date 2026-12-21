<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/hero-zh-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/readme/hero-zh-light.svg" />
    <img alt="Kimi Memory —— 为 Kimi Code CLI 装上跨会话的长期记忆" src="./assets/readme/hero-zh-light.svg" width="100%" />
  </picture>

  <p>
    <a href="./README.en.md">English</a> ·
    <a href="#30-秒上手">30 秒上手</a> ·
    <a href="#真实演示">演示</a> ·
    <a href="./docs/design-story.md">设计故事</a> ·
    <a href="./docs/ARCHITECTURE.md">架构</a> ·
    <a href="https://github.com/Zehee/kimi-code-memory-mcp-server/issues">问题反馈</a>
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

**每个新会话，你的 Agent 都从失忆开始。**

Kimi Memory 是一个本地 stdio MCP 服务器，为 [Kimi Code CLI](https://github.com/MoonshotAI/kimi-code) 提供跨会话的长期记忆：决策、规则、知识自动沉淀，主题线把来龙去脉串起来——而每一条记忆，都是**你自己机器上的 Markdown 文件**，不是黑盒数据库。

## 30 秒上手

```bash
npm install -g kimi-code-memory-mcp-server
kimi-memory-setup
```

重启 `kimi web`，完成。第一次对话时，Agent 会自动调用 `bootstrap_workspace` 恢复这个工作区的精要、记忆索引和最近的对话上下文——从此换会话不丢上下文。

> 需要 Node.js ≥ 22.13（使用内置 `node:sqlite`，没有原生编译依赖）。

## 没有记忆 vs 有记忆

| 每天都在发生 | 装上 Kimi Memory 之后 |
|---|---|
| 新会话第一句：“请问这是什么项目？” | 会话一开始就恢复精要、记忆索引与最近上下文 |
| 同一个架构决策反复讨论三遍 | 决策、规则、知识一次沉淀，回答时带来源引用 |
| 三周后回来，你得重新解释一遍 | 主题线把跨会话的演化串成一条时间线 |
| 记忆躺在向量库里，谁也看不见 | 每条都是可读、可改、可 `git diff` 的 `.md` |
| 改代码时踩回上次刚踩过的坑 | 决策守卫先查历史决策，冲突就停下来问你 |

## 真实演示

真实的 Kimi Code CLI 会话：用户先后要求总结 MCP 记忆服务器与 E2E 测试工具的演进历史，Agent 跨会话召回相关记忆与对话轮次，生成结构化总结。

![Kimi Memory MCP Server 演示](https://github.com/user-attachments/assets/a8947676-1487-47ed-8e0c-8d15f8662618)

## 核心能力

六个能力，围绕同一个目标：让 Agent 记得住、找得回、说得清来源。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/features-zh-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./assets/readme/features-zh-light.svg" />
  <img alt="Kimi Memory 核心能力" src="./assets/readme/features-zh-light.svg" width="100%" />
</picture>

## 三层记忆模型

不是所有信息都该用同一种方式记住。我们按“访问频率”和“生命周期”把记忆分成三层，各自用最合适的方式写入和召回。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/layers-zh-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./assets/readme/layers-zh-light.svg" />
  <img alt="三层记忆模型" src="./assets/readme/layers-zh-light.svg" width="100%" />
</picture>

工作区里的真实样子：

```text
~/.kimi-code-memory/<workspace-id>/
├── essence/essence.md      # 持续认知层：工作区精要（建议 ≤15 KB，保留最近 10 个历史版本）
├── memory/                 # 持久化知识库：Markdown 是真相源
│   ├── decisions/          #   架构与产品决策
│   ├── rules/              #   协作规范与红线
│   ├── knowledge/          #   项目知识
│   └── reference/          #   外部参考
├── refined/refined.sqlite  # 上下文回忆：轮次级摘要（派生索引，可重建）
├── themes/                 # 主题线：只存引用，不复制内容
├── searches/               # 保存的搜索视图
├── trash/                  # 软删除的记忆，可恢复
└── index.json              # 元数据缓存，删了也能重建
```

## 主题追溯：记住的不只是结论，还有来龙去脉

传统的上下文管理是**纵向**的：窗口满了，旧会话被压缩、下沉，细节随之消失。但真实的工程思考是**横向**的——同一个主题会散落在好几周的好几个会话里。

主题追溯做的事，就是在这条时间轴上，把属于同一主题的对话轮次和记忆重新连成一条线。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/trace-zh-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./assets/readme/trace-zh-light.svg" />
  <img alt="主题追溯示意" src="./assets/readme/trace-zh-light.svg" width="100%" />
</picture>

仪表盘里的真实时间线（演示数据）：同一个主题跨越 3 个会话，从“JWT 无法撤销”到“决策迁移到 OAuth2”，每一轮对话和它沉淀出的记忆都在同一条线上。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/dashboard-zh-timeline-dark.webp" />
  <source media="(prefers-color-scheme: light)" srcset="./assets/readme/dashboard-zh-timeline-light.webp" />
  <img alt="主题时间线" src="./assets/readme/dashboard-zh-timeline-light.webp" width="100%" />
</picture>

## 决策守卫：改代码之前，先问历史

注入到 `AGENTS.md` 的记忆协议里，最省事也最值钱的一条就是**决策守卫**：在动手改文件、换结构、加依赖之前，Agent 先并行查一遍记忆库和历史对话。

<img alt="Kimi Memory 会话示例" src="./assets/readme/terminal-zh.svg" width="100%" />

- **命中一致** → 引用来源（`> 来源：memory/decisions/xxx`）然后继续；
- **命中冲突** → 停下来报告冲突，让你拍板；
- **没有命中但很重要** → 问你要不要记成一条新的决策。

## 记忆是你的：Markdown 优先

每条记忆在写入前会经过判断和结构化，然后以 Markdown + YAML frontmatter 落盘。你可以直接读、改、搜索、`git diff`，也可以把它交给任何能读文本的模型。

```markdown
---
key: 'auth-jwt-to-oauth2'
title: '认证从 JWT 迁移到 OAuth2'
tags: [decision, auth, oauth2]
createdAt: '2026-12-09T10:00:00.000Z'
updatedAt: '2026-12-09T10:12:00.000Z'
---

# 认证从 JWT 迁移到 OAuth2

## 决策
用 OAuth2 授权码流程 + 短期会话，替换自签 JWT。

## 理由
- 需要支持第三方登录，JWT 无法承接
- 撤销能力：会话可即时失效
- 审计要求：令牌签发必须可追踪

> 来源：memory/decisions/auth-jwt-to-oauth2
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/dashboard-zh-memories-dark.webp" />
  <source media="(prefers-color-scheme: light)" srcset="./assets/readme/dashboard-zh-memories-light.webp" />
  <img alt="在仪表盘中浏览记忆" src="./assets/readme/dashboard-zh-memories-light.webp" width="100%" />
</picture>

## 可视化仪表盘

仪表盘是一个**只监听本机回环地址**的本地服务，用来浏览记忆、编辑精要、回看主题时间线、管理搜索视图，支持中英文与明暗主题。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/readme/dashboard-zh-overview-dark.webp" />
  <source media="(prefers-color-scheme: light)" srcset="./assets/readme/dashboard-zh-overview-light.webp" />
  <img alt="Kimi Memory 仪表盘" src="./assets/readme/dashboard-zh-overview-light.webp" width="100%" />
</picture>

```bash
kimi-memory-vis                 # 独立启动
kimi-memory-vis --port 59000    # 自定义端口；还支持 --no-open、--workspace
```

也可以让 Agent 直接调用 `open_memory_dashboard`；想让仪表盘随 MCP 服务器自动打开，设置 `KIMI_MEMORY_AUTO_VIS=1`（默认关闭，因为仪表盘会展示工作区记忆）。

安全边界：

- 所有 `/api/*` 读写都要 Bearer 鉴权，并校验 Host / Origin（防 DNS rebinding 与跨站请求）；
- 令牌只通过 URL fragment 传给浏览器（不会进入请求日志），页面读取后立即转入 `sessionStorage` 并清除 fragment；
- 令牌只保存在工作区私有运行文件（`0600`）中，供同工作区的其他 MCP 进程认证复用；
- 按工作区单例运行：同一工作区的多个 MCP 进程只会有一个仪表盘实例、一个浏览器窗口。

## 为什么不是向量数据库

| | 向量库记忆 | 会话摘要记忆 | **Kimi Memory** |
|---|---|---|---|
| 存储形态 | embedding 黑盒 | 一段自动摘要 | 你自己的 Markdown 文件 |
| 为什么召回它 | 相似度分数 | 无从解释 | 路径 + 标签 + 关键词 + 来源引用 |
| 写入成本 | 需要 embedding 调用 | 需要 LLM 总结 | **零 token**：提炼是本地确定性规则，不调用 LLM |
| 额外依赖 | 向量数据库 / 云服务 | 无 | 无（文件系统 + `node:sqlite`） |
| 跨会话主题 | 不支持 | 不支持 | 主题线 |
| 审计与纠错 | 很难 | 很难 | `git diff`、直接编辑、软删除可恢复 |

对 coding agent 来说，最有价值的记忆通常是**精确的决策、明确的规则、已知的项目事实**——它们用“路径 + 标签 + 关键词 + 主题引用”检索，比语义相似度更确定、更可解释。所以我们把默认路径做得刻意轻量，同时保留可选的 embedding / LLM 插件位（见路线图）。

完整的设计取舍见 [`docs/design-story.md`](./docs/design-story.md) 与 [`docs/0.agent-memory-market-research.md`](./docs/0.agent-memory-market-research.md)。

## 工程保证

记忆是要长期信任的东西，所以底座比功能更讲究：

| 保证 | 做法 |
|---|---|
| **不丢写** | 唯一临时文件 + `fsync` + `rename` 原子落盘 |
| **不打架** | 跨进程工作区锁：租约 + 心跳 + 陈旧持有者回收 |
| **崩溃可恢复** | 写入日志（prepared / committed），启动时自动重放或回滚 |
| **不覆盖你的修改** | 乐观并发：`expectedRevision` / `expectedContentHash`，冲突即拒绝 |
| **删了还能反悔** | 软删除到 `trash/`，`restore_memory` 原样恢复（保留 id 与 revision） |
| **索引坏了不慌** | Markdown 是真相源，`sync_workspace_index` 一键重建 |
| **仪表盘不外泄** | 回环绑定 + Bearer + Host/Origin 校验 + 一次性 fragment 令牌 |
| **可运维** | `--doctor` 体检、`--export-data` 导出、`--backup-data` 快照、`--prune-data` 清理 |

## 安装与升级

常规安装只需要首屏那两条命令。下面是升级、高级配置与排错。

### 升级

```bash
npm install -g kimi-code-memory-mcp-server@latest
kimi-memory-setup --force
```

升级后请重启 `kimi web` 或 CLI，让正在运行的 MCP 实例加载新版本。

<details>
<summary>自动配置详情与源码安装</summary>

`kimi-memory-setup` 会检测 `~/.kimi-code`，注入 `AGENTS.md` 记忆协议，并在 `mcp.json` 中注册 `kimi-memory` 服务器。旧版本安装过的 `memory-manage` Skill 目录会在升级时按 manifest 归属自动清理（用户修改过的会保留）。

安装是**可逆的**：每一步都会先备份原文件，并把写入内容、安装前是否已存在、备份位置写入 `~/.kimi-code/memory-setup/manifest.json`；任一步失败都会整体回滚到安装前的状态。

```bash
# 预览变更，不写入文件
kimi-memory-setup --dry-run

# 移除注入的配置（只删除本工具写入且之后未被修改的内容）
kimi-memory-setup --undo

# 清理安装备份
kimi-memory-setup --purge-backups

# 未全局安装时，也可通过 npx 运行
npx -p kimi-code-memory-mcp-server kimi-memory-setup
```

如果目标位置已存在本工具不拥有且会写入的内容（例如 `mcp.json` 中已有的 `kimi-memory` 条目），安装会停下并报告冲突，不会覆盖。此时显式使用 `--force` 才会覆盖，原内容仍会先备份。本工具不再安装或维护 skill，你自己创建的同名 skill 目录会被保留不动。

协议注入支持按项目启用：`kimi-memory-setup --scope workspace` 会把记忆协议写入当前项目目录的 `AGENTS.md`（可提交进版本库），而不影响机器上其他项目；`--scope workspace --undo` 只移除该项目的协议块。

从源码构建：

```bash
git clone https://github.com/Zehee/kimi-code-memory-mcp-server.git
cd kimi-code-memory-mcp-server
npm install
npm run build
```

</details>

<details>
<summary>工作区数据维护（只操作当前目录对应的记忆库）</summary>

```bash
# 体检：dry-run 迁移报告（缺 ID / legacy 引用 / 孤儿 / 损坏文件），不修改任何东西
kimi-memory-setup --doctor

# 导出权威数据（memory/notes/essence/themes/searches/index）到目录
kimi-memory-setup --export-data <dir>

# 快照备份到 <store>/backups/<时间戳>/，默认保留 5 份
kimi-memory-setup --backup-data --keep 5

# 按保留期清理回收站 / essence 历史 / journal（默认 30 天）
kimi-memory-setup --prune-data --older-than 30

# 清除本工具派生的数据（主题/搜索视图/精炼库/历史/回收站/运行文件）
kimi-memory-setup --purge-derived-data
```

破坏性维护命令都在工作区锁内执行；宿主拥有的 `wire.jsonl` 永远不会被触碰，报告中会列出残留数量。

</details>

<details>
<summary>手动配置 Kimi Code CLI</summary>

编辑 `~/.kimi-code/mcp.json`。通过 `npx` 运行时：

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

全局安装或从源码构建时，将 `command` 设为 `node`，并将 `args` 设为对应 `dist/server.js` 的绝对路径：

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

> **Windows 原生二进制注意**：如果裸 `node` / `npx` 报 `spawn ... ENOENT`，请将 `command` 换成可执行文件的绝对路径。`kimi-memory-setup` 会自动生成绝对路径，推荐优先使用。

服务器名称必须保留为 **`kimi-memory`**，因为注入的规则通过 `mcp__kimi-memory__*` 调用工具。宿主以 `mcp__<server>__<tool>` 暴露全部 MCP 工具，这个前缀同时避免与其他 MCP 服务器或内置工具的通用名（如 `search`、`delete`、`move`）冲突；注入协议中对关键调用使用全限定名，工具描述也以 memory / conversation / theme 等领域词开头便于选择。`deferred: true` 让支持动态工具的宿主在工具名称通过 `tools_added` 广播后，使用 `select_tools` 按需加载完整 schema；协议只加载已广播的精确名称，慢启动工具可能晚于首轮发现窗口到达。不支持动态加载的宿主会忽略该字段并直接注入基线工具。修改后重启 Kimi Code CLI。

</details>

<details>
<summary>故障排查</summary>

- **`spawn npx ENOENT` / `spawn node ENOENT`**：改用 Node 与 `dist/server.js` 的绝对路径，或运行 `kimi-memory-setup --force`。
- **改了 `mcp.json` 但 `/new` 后仍不生效**：连接失败会被当前进程缓存，需要重启 `kimi web` 或 CLI。
- **首轮没有 `bootstrap_workspace`，或 `select_tools` 报 `Unknown tool`**：重新运行 `kimi-memory-setup` 更新动态加载协议，然后重启 CLI；新协议按顺序合并所有 `tools_added` / `tools_removed`，只加载当前可加载集合中的精确名称。若首轮经常缺少工具，在 `~/.kimi-code/config.toml` 的 `[mcp]` 下设置 `startup_wait_ms = 10000`（可按需调大）以延长首轮发现等待。`startupTimeoutMs` 是单服务器连接超时，不会延长这个发现窗口。
- **首次对话报 `MCP server "kimi-memory" failed: Timed out after 30000ms`**：当前版本先完成 MCP 握手再执行启动恢复，避免工作区大或锁等待拖慢初始化；同时重新运行 `kimi-memory-setup`（或在 `mcp.json` 中补上 `startupTimeoutMs: 120000`）后重启 CLI。
- **切换工作区后 MCP 不可用**：升级到 0.4.1+ 并重启，旧版本存在仪表盘端口竞态。
- **启动时弹出多个仪表盘窗口**：升级到 0.5.1+ 并重启；同一工作区现在只保留一个仪表盘实例，多个 MCP 进程自动复用，只打开一个浏览器窗口。
- **查看连接日志**：`~/.kimi-code/logs/kimi-code.log`。

</details>

<details>
<summary>手动安装 AGENTS.md 启动钩子</summary>

自动 setup 已包含这一步；仅手动安装时需要：

```bash
cp assets/user-agents.md ~/.kimi-code/AGENTS.md
```

`assets/user-agents.md` 是记忆协议模板（`kimi-memory-setup` 会把它注入 `AGENTS.md` 的标记区块中）；仓库根目录的 `AGENTS.md` 是本仓库自身的开发约定，不要复制到用户目录。工具的意图说明与参数约定已写在各自描述里，不再需要单独的 Skill。请确保 MCP 服务器注册名为 `kimi-memory`，并保持 `AGENTS.md` 只包含记忆相关约定。

</details>

## 参考信息

<details>
<summary>工具、Prompts 与 Resources（24 个工具）</summary>

| 工具 | 用途 |
|------|------|
| `remember` / `recall` / `delete` / `move` / `restore_memory` | 写入、读取、删除、移动、恢复记忆 |
| `search` / `list` / `list_tags` | 搜索与列出记忆或标签 |
| `organize_memories` / `rollback_essence` / `sync_workspace_index` | 提炼工作区精要、回滚精要、重建索引 |
| `bootstrap_workspace` / `load_more_context` | 恢复工作区与更早的上下文 |
| `get_current_workspace` | 查看当前工作区 ID、cwd 与存储路径 |
| `search_context` / `load_turn_context` | 跨会话搜索、加载指定轮次 |
| `tag_theme` / `trace_theme` / `list_themes` / `delete_theme` | 管理并追溯主题 |
| `list_search_views` / `delete_search_view` | 管理保存的搜索视图 |
| `refine_session_turns` | 生成轮次级摘要 |
| `open_memory_dashboard` | 打开可视化仪表盘 |

| Prompt | 用途 |
|--------|------|
| `memory-decision-check` | 修改文件前检查相关历史决策 |
| `memory-theme-trace` | 追溯主题的跨会话演化 |
| `memory-session-summary` | 总结当前会话并建议相关主题 |

| Resource URI | 用途 |
|--------------|------|
| `memory://<folder>/<key>` | 读取一条 Markdown 记忆 |
| `theme://<theme>` | 读取主题关联摘要 |
| `essence://essence` | 读取工作区精要 |

</details>

<details>
<summary>存储布局与环境变量</summary>

数据默认存储在 `~/.kimi-code-memory/<workspace-id>/`：

```text
workspace-a1b2c3d4/
├── index.json              # 可重建的元数据缓存
├── memory/                 # decisions / knowledge / rules / reference
├── essence/essence.md      # 工作区精要（建议 ≤15 KB，history/ 保留最近 10 个旧版本）
├── notes/                  # 临时速记
├── themes/                 # 主题到轮次/记忆的引用
├── searches/               # 保存的搜索视图
├── trash/                  # 已删除记忆（可用 restore_memory 恢复）
├── refined/refined.sqlite  # 轮次级摘要
└── runtime/                # 仪表盘运行文件（含访问令牌，0600）
```

| 变量 | 用途 |
|------|------|
| `MEMORY_STORE_ROOT` | 覆盖默认存储根目录。 |
| `MEMORY_SESSIONS_ROOT` | 覆盖默认的 `~/.kimi-code/sessions` 路径。 |
| `KIMI_CODE_HOME` | 从 `<KIMI_CODE_HOME>/sessions` 读取会话。 |
| `KIMI_MEMORY_AUTO_VIS` | 是否随 MCP 服务器自动启动仪表盘，默认关闭；设为 `1`/`true` 开启。 |
| `KIMI_MEMORY_VIS_PORT` | 仪表盘起始端口，默认 `58628`，被占用时自动向后尝试。 |
| `KIMI_MEMORY_VIS_HOST` | 仪表盘绑定地址，默认 `127.0.0.1`，仅允许回环地址。 |
| `KIMI_MEMORY_MAX_SCAN_BYTES` | 单次搜索的 wire 扫描字节预算（默认 32 MiB，超限返回 partial 结果）。 |
| `KIMI_MEMORY_REDACT_PATTERNS` | 换行分隔的正则列表，写入精炼摘要前做尽力脱敏（不能保证清除所有秘密）。 |
| `KIMI_MEMORY_BG_INDEX` | 后台增量精炼开关，默认开启；设为 `0` 关闭（如测试环境）。 |
| `KIMI_MEMORY_FAULT` | 仅测试用故障注入（`点:动作` 列表），生产环境不要设置。 |

数据边界：服务器不会主动打开 `.env`、SSH 私钥等敏感文件，只读取记忆存储、会话 `wire.jsonl` 与它自己拥有的配置文件。但会话内容会被处理——用户与助手的文本、工具参数与工具结果会被解析成轮次摘要，因此对话中出现过的密钥同样会进入本地摘要、搜索视图与工具返回结果。请把记忆目录当作敏感数据保管。

</details>

## FAQ

**记忆存在哪里？会上传吗？**
只存在本机 `~/.kimi-code-memory/<workspace-id>/`，不联网、不需要任何云服务。

**需要向量库、embedding 或额外的 LLM 调用吗？**
不需要。会话提炼是纯本地、确定性的规则，零 token 开销；检索走关键词 + 标签 + 主题引用。

**多个项目会串记忆吗？**
不会。每个工作区有独立的存储、索引和仪表盘实例。

**删除的记忆能找回吗？**
能。`delete` 是软删除，条目进入 `trash/`，用 `restore_memory` 原样恢复，主题引用也会重新激活。

**我直接改了 `.md` 文件会怎样？**
下次索引对账时会检测到外部修改并更新缓存；通过工具写入时还有 revision / contentHash 乐观并发保护，不会静默覆盖你的改动。

**卸载会留下什么？**
`kimi-memory-setup --undo` 只移除本工具写入且未被修改的内容；`--purge-derived-data` 清理主题、搜索视图、精炼库、历史、回收站与运行文件，并报告未触碰的宿主会话文件数量。

**只能配合 Kimi Code CLI 用吗？**
跨会话上下文恢复依赖 Kimi Code 的 `wire.jsonl`，这部分是 Kimi 专属；但记忆本身是纯 Markdown，任何能读文本的模型都能直接使用。

## 路线图

- [x] 模块化源码结构、ESLint + Prettier
- [x] 三层记忆 + 主题追溯 + 决策守卫
- [x] 可视化仪表盘（鉴权、中英文、明暗主题）
- [x] 上下文 / 主题工具的核心测试覆盖
- [ ] 可选本地 embedding 搜索
- [ ] 可选 LLM 精炼轮次
- [ ] 可插拔 wire 格式适配器
- [ ] 内存使用 benchmark

## 开发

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

README 里的矢量素材由 `node scripts/readme-assets.mjs` 生成（logo、hero、特性卡、三层模型、主题时间线、终端示意），改文案后重新运行即可。

贡献指南见 [`docs/CONTRIBUTING.zh-CN.md`](./docs/CONTRIBUTING.zh-CN.md)。

<details>
<summary>项目结构</summary>

```text
src/
├── server.ts              # MCP 服务器入口
├── config.ts              # 默认值与路径
├── setup-cli.ts           # kimi-memory-setup 自动配置 CLI
├── vis-cli.ts             # kimi-memory-vis 仪表盘 CLI
├── theme-manager.ts       # 主题存储
├── refined-manager.ts     # 精炼轮次存储（node:sqlite）
├── dao/                   # index.json DAO（3-kv）与 Markdown 文件操作
├── context/               # wire.jsonl 解析与上下文恢复
├── refine/                # 轮次提炼：提取器、存储、适配器
├── tools/                 # 工具 schema 与分发（记忆/上下文/主题/系统）
├── prompts/               # MCP prompts
├── resources/             # MCP resources
├── vis/                   # 仪表盘：Hono API、自动启动、静态前端
└── utils/                 # frontmatter、搜索、路径、校验、锁、journal 等
```

</details>

## 相关文档

- [`docs/design-story.md`](./docs/design-story.md) —— 为什么不选向量库与图数据库，以及三层模型是怎么来的
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) —— 系统设计与数据流
- [`docs/three-layer-memory-model.zh-CN.md`](./docs/three-layer-memory-model.zh-CN.md) —— 本服务器背后的记忆模型理论
- [`docs/search-logic.zh-CN.md`](./docs/search-logic.zh-CN.md) —— `search` 与 `search_context` 的实现逻辑
- [`docs/0.agent-memory-market-research.md`](./docs/0.agent-memory-market-research.md) —— 主流记忆系统调研与定位
- [`docs/CONTRIBUTING.zh-CN.md`](./docs/CONTRIBUTING.zh-CN.md) —— 如何贡献

## 许可证

MIT
