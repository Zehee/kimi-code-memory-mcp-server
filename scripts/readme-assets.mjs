/**
 * Generate the README visual assets (logo, hero, feature grid, diagrams).
 *
 * Usage: node scripts/readme-assets.mjs
 * Output: assets/readme/*.svg
 *
 * Every asset is emitted for a language (zh / en) and a color scheme
 * (light / dark) so the README can switch with <picture>.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets', 'readme');
fs.mkdirSync(OUT, { recursive: true });

const FONT =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif";
const MONO =
  "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";

const ACCENT = {
  indigo: '#6366f1',
  violet: '#8b5cf6',
  cyan: '#22d3ee',
  sky: '#38bdf8',
  emerald: '#34d399',
  amber: '#f59e0b',
  rose: '#f43f5e',
};

const SCHEME = {
  dark: {
    bg: '#0b0e17',
    bg2: '#12172a',
    panel: '#141a2e',
    panel2: '#1a2138',
    line: '#27314d',
    text: '#eef1f8',
    muted: '#a3aecb',
    dim: '#6f7b9e',
    chip: '#1b2238',
    chipText: '#c7d0ea',
    shadow: 'rgba(0,0,0,0.45)',
    glowOpacity: 0.42,
  },
  light: {
    bg: '#ffffff',
    bg2: '#f5f6fd',
    panel: '#ffffff',
    panel2: '#f7f8fe',
    line: '#e1e5f4',
    text: '#0f1428',
    muted: '#4d5878',
    dim: '#8792b3',
    chip: '#f1f3fd',
    chipText: '#3c4670',
    shadow: 'rgba(30,41,82,0.10)',
    glowOpacity: 0.2,
  },
};

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Rough advance-width estimate for the system UI font (and the monospace
 * stack when `mono` is true). Only used for layout, so a little slack is
 * better than a little overflow.
 */
function textWidth(str, size, weight = 400, mono = false) {
  let w = 0;
  for (const ch of String(str)) {
    const code = ch.codePointAt(0);
    if (code > 0x2e80) w += 1.0;
    else if (mono) w += 0.62;
    else if (ch === ' ') w += 0.28;
    else if (/[ilj.,'|!:;]/.test(ch)) w += 0.3;
    else if (/[A-Z]/.test(ch)) w += 0.68;
    else if (/[mwMW@]/.test(ch)) w += 0.86;
    else w += 0.55;
  }
  return w * size * (weight >= 600 && !mono ? 1.05 : 1);
}

const NO_LINE_START = '，。、；：！？）》」』”’%…';
const NO_LINE_END = '（《「『“‘';

/** Greedy wrap: Latin by word, CJK by character, with CJK punctuation rules. */
function wrap(str, size, maxWidth, weight = 400) {
  const tokens = [];
  let buffer = '';
  for (const ch of String(str)) {
    if (ch.codePointAt(0) > 0x2e80) {
      if (buffer) tokens.push(buffer), (buffer = '');
      tokens.push(ch);
    } else if (ch === ' ') {
      if (buffer) tokens.push(buffer), (buffer = '');
      tokens.push(' ');
    } else {
      buffer += ch;
    }
  }
  if (buffer) tokens.push(buffer);

  const lines = [];
  let line = '';
  for (const token of tokens) {
    const candidate = line + token;
    if (line && textWidth(candidate.trim(), size, weight) > maxWidth) {
      lines.push(line.trim());
      line = token === ' ' ? '' : token;
    } else {
      line = candidate;
    }
  }
  if (line.trim()) lines.push(line.trim());

  // CJK typography: closing punctuation never starts a line, opening
  // punctuation never ends one.
  for (let i = 1; i < lines.length; i++) {
    while (lines[i] && NO_LINE_START.includes(lines[i][0])) {
      lines[i - 1] += lines[i][0];
      lines[i] = lines[i].slice(1);
    }
  }
  for (let i = lines.length - 1; i > 0; i--) {
    const last = lines[i - 1][lines[i - 1].length - 1];
    if (last && NO_LINE_END.includes(last)) {
      lines[i] = last + lines[i];
      lines[i - 1] = lines[i - 1].slice(0, -1);
    }
  }
  return lines.filter((l) => l.length > 0);
}

function textBlock({ x, y, lines, size, weight = 400, fill, lineHeight = 1.5, anchor = 'start', family = FONT }) {
  return lines
    .map(
      (line, i) =>
        `<text x="${x}" y="${(y + i * size * lineHeight).toFixed(1)}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(line)}</text>`,
    )
    .join('\n');
}

function write(name, svg) {
  const file = path.join(OUT, name);
  fs.writeFileSync(file, svg.trim() + '\n');
  return file;
}

/* ------------------------------------------------------------------ */
/* Logo                                                                */
/* ------------------------------------------------------------------ */

/**
 * Mark: three memory layers with one thread woven through them, ending in a
 * node. The thread is the product's signature idea — a line of thought that
 * survives across sessions.
 */
function logoMarkInner() {
  const thread = 'M 24 77 C 41 71, 44 53, 58 45 S 70 29, 74 19';
  return `
  <defs>
    <mask id="km-gap" maskUnits="userSpaceOnUse" x="0" y="0" width="96" height="96">
      <rect width="96" height="96" fill="#ffffff"/>
      <path d="${thread}" fill="none" stroke="#000000" stroke-width="11" stroke-linecap="round"/>
    </mask>
  </defs>
  <g mask="url(#km-gap)">
    <rect width="96" height="96" rx="24" fill="url(#km-badge)"/>
    <rect width="96" height="96" rx="24" fill="url(#km-sheen)"/>
    <rect x="20" y="26" width="56" height="11" rx="5.5" fill="#ffffff" opacity="0.95"/>
    <rect x="20" y="43" width="56" height="11" rx="5.5" fill="#ffffff" opacity="0.62"/>
    <rect x="20" y="60" width="56" height="11" rx="5.5" fill="#ffffff" opacity="0.34"/>
  </g>
  <path d="${thread}" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round"/>
  <circle cx="74" cy="19" r="13" fill="#ffffff" opacity="0.22"/>
  <circle cx="74" cy="19" r="7.5" fill="#ffffff"/>`;
}

function logoMark() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96" role="img" aria-label="Kimi Memory">
  <defs>
    <linearGradient id="km-badge" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#6366f1"/>
      <stop offset="0.55" stop-color="#8b5cf6"/>
      <stop offset="1" stop-color="#c026d3"/>
    </linearGradient>
    <linearGradient id="km-sheen" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.28"/>
      <stop offset="0.5" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  ${logoMarkInner()}
</svg>`;
}

function logoLockup(scheme) {
  const c = SCHEME[scheme];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 96" width="420" height="96" role="img" aria-label="Kimi Memory">
  <defs>
    <linearGradient id="km-badge" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#6366f1"/>
      <stop offset="0.55" stop-color="#8b5cf6"/>
      <stop offset="1" stop-color="#c026d3"/>
    </linearGradient>
    <linearGradient id="km-sheen" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.28"/>
      <stop offset="0.5" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="km-word" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${c.text}"/>
      <stop offset="1" stop-color="${scheme === 'dark' ? '#c4b5fd' : '#6d28d9'}"/>
    </linearGradient>
  </defs>
  ${logoMarkInner()}
  <text x="116" y="60" font-family="${FONT}" font-size="44" font-weight="700" fill="url(#km-word)" letter-spacing="-0.5">Kimi Memory</text>
</svg>`;
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

const COPY = {
  zh: {
    tagline: '为 Kimi Code CLI 装上跨会话的长期记忆',
    chips: ['记忆即文件', '跨会话主题线', '离线可用'],
  },
  en: {
    tagline: 'Long-term memory for Kimi Code CLI',
    chips: ['Memory as files', 'Cross-session themes', 'Works offline'],
  },
};

function heroSvg(lang, scheme) {
  const c = SCHEME[scheme];
  const copy = COPY[lang];
  const W = 1200;
  const H = 520;

  // Decorative timeline strip.
  const baseY = 462;
  const sessions = [
    { x: 150, w: 150 },
    { x: 330, w: 150 },
    { x: 510, w: 150 },
    { x: 690, w: 150 },
    { x: 870, w: 150 },
  ];
  const bars = [];
  const heights = [16, 26, 34, 20, 28, 40, 22, 30, 18, 36, 24, 30, 42, 20, 26, 32, 18, 28, 38, 22];
  let barIndex = 0;
  const turnPositions = [];
  sessions.forEach((s) => {
    for (let i = 0; i < 4; i++) {
      const h = heights[barIndex % heights.length];
      const x = s.x + 22 + i * 28;
      bars.push(
        `<rect x="${x}" y="${baseY - 6 - h}" width="12" height="${h}" rx="4" fill="${c.dim}" opacity="${0.35 + (i % 2) * 0.12}"/>`,
      );
      turnPositions.push({ x: x + 6, y: baseY - 6 - h });
      barIndex++;
    }
  });

  const threads = [
    { color: ACCENT.indigo, picks: [0, 5, 10, 15], lift: 58 },
    { color: ACCENT.cyan, picks: [2, 7, 12, 17], lift: 42 },
    { color: ACCENT.amber, picks: [3, 9, 14, 19], lift: 28 },
  ];

  const threadPaths = threads
    .map((t) => {
      const pts = t.picks.map((p) => turnPositions[p]);
      let d = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const cur = pts[i];
        const midX = (prev.x + cur.x) / 2;
        const top = Math.min(prev.y, cur.y) - t.lift;
        d += ` C ${midX} ${top}, ${midX} ${top}, ${cur.x} ${cur.y}`;
      }
      const nodes = pts.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="5" fill="${t.color}"/>`).join('');
      return `<path d="${d}" fill="none" stroke="${t.color}" stroke-width="3" stroke-linecap="round" opacity="0.95"/>
      ${nodes}`;
    })
    .join('\n');

  const sessionBoxes = sessions
    .map(
      (s) =>
        `<rect x="${s.x}" y="${baseY - 52}" width="${s.w}" height="64" rx="12" fill="${c.panel2}" stroke="${c.line}" stroke-width="1"/>`,
    )
    .join('\n');

  const chipSvg = (() => {
    const gap = 14;
    const sizes = copy.chips.map((chip) => textWidth(chip, 17, 600) + 36);
    const total = sizes.reduce((a, b) => a + b, 0) + gap * (copy.chips.length - 1);
    let x = (W - total) / 2;
    return copy.chips
      .map((chip, i) => {
        const w = sizes[i];
        const out = `<g>
        <rect x="${x.toFixed(1)}" y="282" width="${w.toFixed(1)}" height="36" rx="18" fill="${c.chip}" stroke="${c.line}"/>
        <text x="${(x + w / 2).toFixed(1)}" y="306" font-family="${FONT}" font-size="17" font-weight="600" fill="${c.chipText}" text-anchor="middle">${esc(chip)}</text>
      </g>`;
        x += w + gap;
        return out;
      })
      .join('\n');
  })();

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Kimi Memory">
  <defs>
    <linearGradient id="hero-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c.bg}"/>
      <stop offset="1" stop-color="${c.bg2}"/>
    </linearGradient>
    <radialGradient id="glow-a" cx="0.18" cy="0.08" r="0.6">
      <stop offset="0" stop-color="${ACCENT.indigo}" stop-opacity="${c.glowOpacity}"/>
      <stop offset="1" stop-color="${ACCENT.indigo}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow-b" cx="0.86" cy="0.14" r="0.55">
      <stop offset="0" stop-color="${ACCENT.violet}" stop-opacity="${c.glowOpacity}"/>
      <stop offset="1" stop-color="${ACCENT.violet}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="edge-fade" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#000000"/>
      <stop offset="0.14" stop-color="#ffffff"/>
      <stop offset="0.86" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#000000"/>
    </linearGradient>
    <mask id="strip-mask">
      <rect x="0" y="330" width="${W}" height="${H - 330}" fill="url(#edge-fade)"/>
    </mask>
    <linearGradient id="hero-word" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${c.text}"/>
      <stop offset="1" stop-color="${scheme === 'dark' ? '#c4b5fd' : '#6d28d9'}"/>
    </linearGradient>
    <linearGradient id="km-badge" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#6366f1"/>
      <stop offset="0.55" stop-color="#8b5cf6"/>
      <stop offset="1" stop-color="#c026d3"/>
    </linearGradient>
    <linearGradient id="km-sheen" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.28"/>
      <stop offset="0.5" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <rect width="${W}" height="${H}" rx="28" fill="url(#hero-bg)"/>
  <rect width="${W}" height="${H}" rx="28" fill="url(#glow-a)"/>
  <rect width="${W}" height="${H}" rx="28" fill="url(#glow-b)"/>

  <g transform="translate(552, 46)">
    ${logoMarkInner()}
  </g>

  <text x="${W / 2}" y="214" font-family="${FONT}" font-size="58" font-weight="700" fill="url(#hero-word)" text-anchor="middle" letter-spacing="-1">Kimi Memory</text>
  <text x="${W / 2}" y="256" font-family="${FONT}" font-size="24" font-weight="500" fill="${c.muted}" text-anchor="middle">${esc(copy.tagline)}</text>

  ${chipSvg}

  <g mask="url(#strip-mask)">
    ${sessionBoxes}
    ${bars.join('\n')}
    ${threadPaths}
    <line x1="120" y1="${baseY + 6}" x2="1080" y2="${baseY + 6}" stroke="${c.line}" stroke-width="2" stroke-linecap="round"/>
  </g>
</svg>`;
}

/* ------------------------------------------------------------------ */
/* Feature grid                                                        */
/* ------------------------------------------------------------------ */

const FEATURES = {
  zh: [
    {
      icon: 'markdown',
      color: ACCENT.indigo,
      title: '记忆就是 Markdown',
      body: '每条记忆都是带 frontmatter 的 .md 文件。可以读、可以改、可以 git diff，不锁在黑盒数据库里。',
    },
    {
      icon: 'layers',
      color: ACCENT.violet,
      title: '三层记忆模型',
      body: '精要层始终在线，知识库按需检索，近期上下文自动恢复——像人一样分层记忆，而不是一锅粥。',
    },
    {
      icon: 'thread',
      color: ACCENT.cyan,
      title: '主题追溯',
      body: '把散落在多个会话里的相关轮次重新串成一条线。三周后回来，Agent 知道的是来龙去脉，而不只是最后一句。',
    },
    {
      icon: 'shield',
      color: ACCENT.emerald,
      title: '决策守卫',
      body: '改代码之前先查历史决策与规则。命中就引用来源，冲突就停下来问你，避免重复踩同一个坑。',
    },
    {
      icon: 'local',
      color: ACCENT.amber,
      title: '本地优先，零依赖',
      body: '不需要向量库、图数据库或云服务。提炼是本地确定性规则，不调用 LLM，零 token 开销。',
    },
    {
      icon: 'dashboard',
      color: ACCENT.rose,
      title: '可视化仪表盘',
      body: '浏览记忆、编辑精要、回看主题时间线。回环地址 + Bearer 鉴权，中英文与明暗主题随时切换。',
    },
  ],
  en: [
    {
      icon: 'markdown',
      color: ACCENT.indigo,
      title: 'Memory is Markdown',
      body: 'Every memory is a .md file with frontmatter. Read it, edit it, git diff it — never a black-box database.',
    },
    {
      icon: 'layers',
      color: ACCENT.violet,
      title: 'Three-layer model',
      body: 'Essence stays online, the knowledge base is queried on demand, recent context is restored automatically.',
    },
    {
      icon: 'thread',
      color: ACCENT.cyan,
      title: 'Theme tracing',
      body: 'Reconnect related turns across sessions into one line. Come back three weeks later and the agent knows the whole story.',
    },
    {
      icon: 'shield',
      color: ACCENT.emerald,
      title: 'Decision guard',
      body: 'Before a change, the agent checks past decisions and rules: cite the source, or stop and ask on conflict.',
    },
    {
      icon: 'local',
      color: ACCENT.amber,
      title: 'Local-first, zero deps',
      body: 'No vector store, no graph database, no cloud. Refinement is local and deterministic — no LLM call, zero token cost.',
    },
    {
      icon: 'dashboard',
      color: ACCENT.rose,
      title: 'Visual dashboard',
      body: 'Browse memories, edit the essence, replay theme timelines. Loopback only, bearer auth, Chinese/English, light/dark.',
    },
  ],
};

function icon(name, color) {
  const common = `fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"`;
  switch (name) {
    case 'markdown':
      return `<g ${common}>
        <path d="M6 3.5h8.5L19 8v12.5H6z"/>
        <path d="M14.5 3.5V8H19"/>
        <path d="M9 12.5h7M9 16h4.5"/>
      </g>`;
    case 'layers':
      return `<g ${common}>
        <path d="M12 3.5 21 8l-9 4.5L3 8z"/>
        <path d="m3 12.5 9 4.5 9-4.5"/>
        <path d="m3 17 9 4.5 9-4.5"/>
      </g>`;
    case 'thread':
      return `<g ${common}>
        <circle cx="5" cy="18" r="2.2"/>
        <circle cx="12" cy="11" r="2.2"/>
        <circle cx="19" cy="5" r="2.2"/>
        <path d="M6.6 16.4 10.4 12.6M13.6 9.4 17.4 6.6"/>
      </g>`;
    case 'shield':
      return `<g ${common}>
        <path d="M12 3 19.5 6v5.6c0 4.3-3 7.6-7.5 9.4-4.5-1.8-7.5-5.1-7.5-9.4V6z"/>
        <path d="m8.8 12 2.4 2.4 4-4.8"/>
      </g>`;
    case 'local':
      return `<g ${common}>
        <rect x="3.5" y="5" width="17" height="6" rx="2"/>
        <rect x="3.5" y="13" width="17" height="6" rx="2"/>
        <path d="M7 8h.01M7 16h.01"/>
      </g>`;
    case 'dashboard':
      return `<g ${common}>
        <rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/>
        <path d="M3.5 9h17"/>
        <path d="M8 13v3M12 11.5V16M16 13.5V16"/>
      </g>`;
    default:
      return '';
  }
}

function featuresSvg(lang, scheme) {
  const c = SCHEME[scheme];
  const items = FEATURES[lang];
  const cols = 3;
  const cardW = 360;
  const cardH = 228;
  const gap = 24;
  const padX = 36;
  const padY = 36;
  const W = padX * 2 + cols * cardW + (cols - 1) * gap;
  const rows = Math.ceil(items.length / cols);
  const H = padY * 2 + rows * cardH + (rows - 1) * gap;

  const cards = items
    .map((item, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = padX + col * (cardW + gap);
      const y = padY + row * (cardH + gap);
      const lines = wrap(item.body, 15.5, cardW - 48);
      return `<g transform="translate(${x}, ${y})">
    <rect width="${cardW}" height="${cardH}" rx="18" fill="${c.panel}" stroke="${c.line}"/>
    <rect x="24" y="26" width="44" height="44" rx="12" fill="${item.color}" opacity="0.14"/>
    <g transform="translate(34, 36)">${icon(item.icon, item.color)}</g>
    <text x="24" y="108" font-family="${FONT}" font-size="20.5" font-weight="700" fill="${c.text}">${esc(item.title)}</text>
    ${textBlock({ x: 24, y: 136, lines, size: 15.5, fill: c.muted, lineHeight: 1.62 })}
  </g>`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Kimi Memory features">
  ${cards}
</svg>`;
}

/* ------------------------------------------------------------------ */
/* Three-layer memory model                                            */
/* ------------------------------------------------------------------ */

const LAYERS = {
  zh: {
    title: '三层记忆模型',
    caption: '不同类型的信息，有不同的写入方式与召回方式',
    layers: [
      {
        color: ACCENT.violet,
        name: '持续认知层',
        tag: '始终在线',
        body: '工作区精要 + 注入的行为协议。每个会话开始时自动载入，Agent 不需要“回忆”自己是谁。',
        files: ['essence/essence.md', 'AGENTS.md'],
      },
      {
        color: ACCENT.indigo,
        name: '持久化知识库',
        tag: '按需检索',
        body: '决策、规则、知识、参考分门别类，Markdown 是真相源，索引只是可重建的缓存。',
        files: ['memory/decisions/', 'memory/rules/', 'memory/knowledge/'],
      },
      {
        color: ACCENT.cyan,
        name: '上下文保持与回忆',
        tag: '自动恢复',
        body: '直接读取 Kimi Code 的会话事件流，提炼成轮次摘要；主题线把跨会话的碎片重新连起来。',
        files: ['wire.jsonl', 'refined/refined.sqlite', 'themes/'],
      },
    ],
  },
  en: {
    title: 'Three-layer memory model',
    caption: 'Different kinds of information deserve different write and recall paths',
    layers: [
      {
        color: ACCENT.violet,
        name: 'Persistent cognition',
        tag: 'always on',
        body: 'Workspace essence plus the injected protocol. Loaded at every session start, so the agent never has to remember who it is.',
        files: ['essence/essence.md', 'AGENTS.md'],
      },
      {
        color: ACCENT.indigo,
        name: 'Durable knowledge base',
        tag: 'queried on demand',
        body: 'Decisions, rules, knowledge and references in typed folders. Markdown is the source of truth; the index is a rebuildable cache.',
        files: ['memory/decisions/', 'memory/rules/', 'memory/knowledge/'],
      },
      {
        color: ACCENT.cyan,
        name: 'Context keep & recall',
        tag: 'auto restore',
        body: 'Reads the Kimi Code session event stream and refines it into turn summaries; theme lines reconnect fragments across sessions.',
        files: ['wire.jsonl', 'refined/refined.sqlite', 'themes/'],
      },
    ],
  },
};

function layersSvg(lang, scheme) {
  const c = SCHEME[scheme];
  const copy = LAYERS[lang];
  const W = 1160;
  const H = 520;
  const rowH = 122;
  const top = 104;

  const rows = copy.layers
    .map((layer, i) => {
      const y = top + i * (rowH + 16);
      // The body column starts after the widest possible title so long
      // English layer names never collide with the description.
      const bodyX = Math.max(300, Math.round(70 + textWidth(layer.name, 23, 700) + 46));
      const lines = wrap(layer.body, 15.5, 820 - bodyX);
      const tagW = textWidth(layer.tag, 13, 600) + 24;

      // File chips: right aligned, wrapping into a second row when needed.
      const chipW = layer.files.map((file) => textWidth(file, 13, 500, true) + 22);
      const chipRows = [[]];
      let cursor = 0;
      layer.files.forEach((_, fi) => {
        if (cursor > 0 && cursor + chipW[fi] > 248) {
          chipRows.push([]);
          cursor = 0;
        }
        chipRows[chipRows.length - 1].push(fi);
        cursor += chipW[fi] + 8;
      });
      const rowCount = chipRows.length;
      const startY = y + (rowH - (rowCount * 28 + (rowCount - 1) * 8)) / 2;
      const files = chipRows
        .map((row, ri) => {
          const total = row.reduce((a, fi) => a + chipW[fi], 0) + 8 * (row.length - 1);
          let x = W - 72 - total;
          const cy = startY + ri * 36;
          return row
            .map((fi) => {
              const w = chipW[fi];
              const out = `<g>
        <rect x="${x.toFixed(1)}" y="${cy.toFixed(1)}" width="${w.toFixed(1)}" height="28" rx="8" fill="${c.chip}" stroke="${c.line}"/>
        <text x="${(x + w / 2).toFixed(1)}" y="${(cy + 19).toFixed(1)}" font-family="${MONO}" font-size="13" font-weight="500" fill="${c.chipText}" text-anchor="middle">${esc(layer.files[fi])}</text>
      </g>`;
              x += w + 8;
              return out;
            })
            .join('\n');
        })
        .join('\n');

      return `<g>
    <rect x="36" y="${y}" width="${W - 72}" height="${rowH}" rx="18" fill="${c.panel}" stroke="${c.line}"/>
    <rect x="36" y="${y}" width="6" height="${rowH}" rx="3" fill="${layer.color}"/>
    <text x="70" y="${y + 46}" font-family="${FONT}" font-size="23" font-weight="700" fill="${c.text}">${esc(layer.name)}</text>
    <rect x="70" y="${y + 60}" width="${tagW.toFixed(1)}" height="26" rx="13" fill="${layer.color}" opacity="0.16"/>
    <text x="${(70 + tagW / 2).toFixed(1)}" y="${y + 78}" font-family="${FONT}" font-size="13" font-weight="600" fill="${layer.color}" text-anchor="middle">${esc(layer.tag)}</text>
    ${textBlock({ x: bodyX, y: y + 46, lines, size: 15.5, fill: c.muted, lineHeight: 1.6 })}
    ${files}
  </g>`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(copy.title)}">
  <text x="36" y="52" font-family="${FONT}" font-size="28" font-weight="700" fill="${c.text}">${esc(copy.title)}</text>
  <text x="36" y="82" font-family="${FONT}" font-size="16" fill="${c.muted}">${esc(copy.caption)}</text>
  ${rows}
</svg>`;
}

/* ------------------------------------------------------------------ */
/* Theme tracing timeline                                              */
/* ------------------------------------------------------------------ */

const TRACE = {
  zh: {
    title: '主题追溯：在时间的废墟里，把一条思路重新接上',
    vertical: '纵向：上下文窗口满了，旧会话被压缩、下沉',
    horizontal: '横向：主题线跨会话存活，随时可以回放',
    labels: { session: '会话', turn: '轮次', cluster: '簇', theme: '主题线' },
    themes: ['登录方案', '缓存设计', '发布流程'],
  },
  en: {
    title: 'Theme tracing: reconnect one line of thought across sunken sessions',
    vertical: 'Vertical: when the window fills, old sessions sink and get compacted',
    horizontal: 'Horizontal: theme lines survive across sessions and can be replayed',
    labels: { session: 'session', turn: 'turn', cluster: 'cluster', theme: 'theme line' },
    themes: ['auth design', 'cache design', 'release flow'],
  },
};

function traceSvg(lang, scheme) {
  const c = SCHEME[scheme];
  const copy = TRACE[lang];
  const W = 1160;
  const H = 520;
  const baseY = 360;
  const sessions = [
    { x: 90, w: 230 },
    { x: 350, w: 230 },
    { x: 610, w: 230 },
    { x: 870, w: 200 },
  ];
  const colors = [ACCENT.indigo, ACCENT.cyan, ACCENT.amber];
  const heights = [22, 34, 46, 28, 38, 52, 30, 24, 44, 36, 26, 48, 32, 40, 28, 44];

  const turns = [];
  let idx = 0;
  sessions.forEach((s, si) => {
    const count = si === 3 ? 4 : 4;
    for (let i = 0; i < count; i++) {
      const h = heights[idx % heights.length];
      const x = s.x + 34 + i * 46;
      turns.push({ index: turns.length, si, x, y: baseY - 8 - h, h, i });
      idx++;
    }
  });

  const themePicks = [
    [0, 5, 9, 13],
    [2, 6, 10, 14],
    [3, 7, 11, 15],
  ];

  const sessionSvg = sessions
    .map(
      (s, i) => `<g>
    <rect x="${s.x}" y="${baseY - 78}" width="${s.w}" height="100" rx="14" fill="${c.panel2}" stroke="${c.line}"/>
    <text x="${s.x + 18}" y="${baseY + 46}" font-family="${FONT}" font-size="14" fill="${c.dim}">${esc(copy.labels.session)} ${String.fromCharCode(65 + i)}</text>
  </g>`,
    )
    .join('\n');

  const barsSvg = turns
    .map((t) => {
      const themeIndex = themePicks.findIndex((p) => p.includes(t.index));
      const color = themeIndex >= 0 ? colors[themeIndex] : c.dim;
      const opacity = themeIndex >= 0 ? 0.95 : 0.4;
      return `<rect x="${t.x}" y="${t.y}" width="14" height="${t.h}" rx="5" fill="${color}" opacity="${opacity}"/>`;
    })
    .join('\n');

  const clusterSvg = sessions
    .map((s, si) => {
      const group = turns.filter((t) => t.si === si).slice(0, 3);
      const x1 = group[0].x - 6;
      const x2 = group[group.length - 1].x + 20;
      return `<line x1="${x1}" y1="${baseY + 8}" x2="${x2}" y2="${baseY + 8}" stroke="${c.dim}" stroke-width="4" stroke-linecap="round" opacity="0.55"/>`;
    })
    .join('\n');

  const threadsSvg = themePicks
    .map((picks, ti) => {
      const pts = picks.map((p) => turns[p]);
      const lift = 70 + ti * 34;
      let d = `M ${pts[0].x + 7} ${pts[0].y}`;
      const segments = [];
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const cur = pts[i];
        const midX = (prev.x + cur.x) / 2;
        const top = Math.min(prev.y, cur.y) - lift;
        d += ` C ${midX} ${top}, ${midX} ${top}, ${cur.x + 7} ${cur.y}`;
        segments.push({ midX, top });
      }
      // Each thread labels a different segment so the chips never collide.
      const anchor = segments[Math.min(ti, segments.length - 1)];
      const labelX = anchor.midX;
      const labelY = anchor.top - 8;
      const w = textWidth(copy.themes[ti], 14, 600) + 26;
      return `<g>
    <path d="${d}" fill="none" stroke="${colors[ti]}" stroke-width="3" stroke-linecap="round"/>
    <rect x="${(labelX - w / 2).toFixed(1)}" y="${(labelY - 22).toFixed(1)}" width="${w.toFixed(1)}" height="28" rx="14" fill="${c.panel}" stroke="${colors[ti]}" stroke-width="1.5"/>
    <text x="${labelX.toFixed(1)}" y="${(labelY - 3).toFixed(1)}" font-family="${FONT}" font-size="14" font-weight="600" fill="${colors[ti]}" text-anchor="middle">${esc(copy.themes[ti])}</text>
  </g>`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(copy.title)}">
  <text x="36" y="52" font-family="${FONT}" font-size="26" font-weight="700" fill="${c.text}">${esc(copy.title)}</text>

  <g>
    <rect x="36" y="74" width="10" height="10" rx="3" fill="${c.dim}"/>
    <text x="56" y="84" font-family="${FONT}" font-size="15" fill="${c.muted}">${esc(copy.vertical)}</text>
    <rect x="36" y="100" width="10" height="10" rx="3" fill="${ACCENT.indigo}"/>
    <text x="56" y="110" font-family="${FONT}" font-size="15" fill="${c.muted}">${esc(copy.horizontal)}</text>
  </g>

  ${threadsSvg}
  ${sessionSvg}
  ${barsSvg}
  ${clusterSvg}

  <line x1="60" y1="${baseY + 30}" x2="${W - 60}" y2="${baseY + 30}" stroke="${c.line}" stroke-width="2" stroke-linecap="round"/>
  <path d="M ${W - 60} ${baseY + 30} l -10 -5 v 10 z" fill="${c.line}"/>

  <g transform="translate(36, ${H - 54})">
    <rect x="0" y="0" width="14" height="20" rx="5" fill="${ACCENT.indigo}"/>
    <text x="24" y="15" font-family="${FONT}" font-size="14" fill="${c.muted}">${esc(copy.labels.turn)}</text>
    <line x1="110" y1="10" x2="150" y2="10" stroke="${c.dim}" stroke-width="4" stroke-linecap="round"/>
    <text x="162" y="15" font-family="${FONT}" font-size="14" fill="${c.muted}">${esc(copy.labels.cluster)}</text>
    <rect x="260" y="0" width="34" height="20" rx="6" fill="${c.panel2}" stroke="${c.line}"/>
    <text x="306" y="15" font-family="${FONT}" font-size="14" fill="${c.muted}">${esc(copy.labels.session)}</text>
    <path d="M 410 14 C 430 0, 450 0, 470 14" fill="none" stroke="${ACCENT.cyan}" stroke-width="3" stroke-linecap="round"/>
    <text x="484" y="15" font-family="${FONT}" font-size="14" fill="${c.muted}">${esc(copy.labels.theme)}</text>
  </g>
</svg>`;
}

/* ------------------------------------------------------------------ */
/* Terminal session mock                                               */
/* ------------------------------------------------------------------ */

const TERMINAL = {
  zh: {
    title: 'kimi — aurora-api',
    lines: [
      { kind: 'user', text: '我们之前为什么选了 SQLite 做缓存？' },
      { kind: 'tool', text: 'search  query="缓存" folder="memory"' },
      { kind: 'tool', text: 'recall  memory/decisions/choose-sqlite-cache' },
      {
        kind: 'agent',
        text: '因为项目要求本地离线可用，且缓存数据量小，SQLite 完全够用，',
      },
      { kind: 'agent', text: '同时避免引入额外服务。来源：memory/decisions/choose-sqlite-cache' },
      { kind: 'user', text: '认证方案后来是怎么改的？' },
      { kind: 'tool', text: 'trace_theme  theme="auth-evolution"' },
      {
        kind: 'agent',
        text: '主题线跨 3 个会话：JWT 现状 → 因第三方登录与审计要求 → 决策迁移到 OAuth2。',
      },
    ],
  },
  en: {
    title: 'kimi — aurora-api',
    lines: [
      { kind: 'user', text: 'Why did we pick SQLite for the cache?' },
      { kind: 'tool', text: 'search  query="cache" folder="memory"' },
      { kind: 'tool', text: 'recall  memory/decisions/choose-sqlite-cache' },
      {
        kind: 'agent',
        text: 'Because the project must run offline, the cache is small, and SQLite',
      },
      { kind: 'agent', text: 'avoids another service. Source: memory/decisions/choose-sqlite-cache' },
      { kind: 'user', text: 'How did the auth design change afterwards?' },
      { kind: 'tool', text: 'trace_theme  theme="auth-evolution"' },
      {
        kind: 'agent',
        text: 'The theme spans 3 sessions: JWT status quo → third-party login and audit → OAuth2 decision.',
      },
    ],
  },
};

function terminalSvg(lang) {
  const copy = TERMINAL[lang];
  const W = 980;
  const lineH = 34;
  const top = 74;
  const H = top + copy.lines.length * lineH + 18;

  const rows = copy.lines
    .map((line, i) => {
      const y = top + i * lineH;
      if (line.kind === 'user') {
        return `<g>
    <text x="34" y="${y}" font-family="${MONO}" font-size="15.5" fill="#7c87ad">›</text>
    <text x="56" y="${y}" font-family="${FONT}" font-size="16" font-weight="600" fill="#f2f4fb">${esc(line.text)}</text>
  </g>`;
      }
      if (line.kind === 'tool') {
        return `<g>
    <rect x="56" y="${y - 19}" width="${(textWidth(line.text, 14, 500, true) + 28).toFixed(1)}" height="26" rx="8" fill="#1b2440" stroke="#2b3762"/>
    <text x="70" y="${y}" font-family="${MONO}" font-size="14" font-weight="500" fill="#93c5fd">${esc(line.text)}</text>
  </g>`;
      }
      return `<text x="56" y="${y}" font-family="${FONT}" font-size="15.5" fill="#c3cbe4">${esc(line.text)}</text>`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Kimi Memory session">
  <defs>
    <linearGradient id="term-bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0f1322"/>
      <stop offset="1" stop-color="#0a0d18"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" rx="16" fill="url(#term-bg)" stroke="#232b47"/>
  <rect x="1" y="1" width="${W - 2}" height="46" rx="16" fill="#151a2d"/>
  <rect x="1" y="30" width="${W - 2}" height="17" fill="#151a2d"/>
  <circle cx="28" cy="24" r="6" fill="#f87171"/>
  <circle cx="50" cy="24" r="6" fill="#fbbf24"/>
  <circle cx="72" cy="24" r="6" fill="#34d399"/>
  <text x="${W / 2}" y="29" font-family="${MONO}" font-size="13.5" fill="#8a94b8" text-anchor="middle">${esc(copy.title)}</text>
  ${rows}
</svg>`;
}

/* ------------------------------------------------------------------ */

const written = [];
written.push(write('logo-mark.svg', logoMark()));
for (const scheme of ['light', 'dark']) {
  written.push(write(`logo-${scheme}.svg`, logoLockup(scheme)));
}
for (const lang of ['zh', 'en']) {
  for (const scheme of ['light', 'dark']) {
    written.push(write(`hero-${lang}-${scheme}.svg`, heroSvg(lang, scheme)));
    written.push(write(`features-${lang}-${scheme}.svg`, featuresSvg(lang, scheme)));
    written.push(write(`layers-${lang}-${scheme}.svg`, layersSvg(lang, scheme)));
    written.push(write(`trace-${lang}-${scheme}.svg`, traceSvg(lang, scheme)));
  }
  written.push(write(`terminal-${lang}.svg`, terminalSvg(lang)));
}

for (const file of written) {
  console.log(path.relative(ROOT, file).replace(/\\/g, '/'), fs.statSync(file).size);
}
