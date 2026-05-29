# Notepod MVP Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 构建 Notepod MVP——本地优先的「Project → Node」双轴规划工具，三列 UI，拖拽排序、优先级颜色、状态/DDL、Node 构思三栏 + ToDo + 进展记录 + 结果产出，所有编辑实时落盘成真实 `project.md`。

**Architecture:** npm workspaces 单仓三包：`shared/`（领域类型）、`server/`（Fastify 本地后端，负责 Markdown 解析/序列化与文件夹读写）、`web/`（Vite + React 前端）。后端把每个 Project 存成 `~/notepod/<project>/project.md`，前端编辑经防抖后 `PUT` 回后端落盘。核心可测逻辑是 Markdown 的双向无损往返（parse ⇄ serialize）。

**Tech Stack:** TypeScript 全栈；后端 Fastify + gray-matter；前端 React 18 + Vite + Zustand + dnd-kit + Tiptap（含 tiptap-markdown）；测试 Vitest（后端逻辑 + 前端 store/解析）+ React Testing Library（关键组件）。

> 设计依据：`docs/plans/2026-05-29-notepod-design.md`，可交互原型：`mockup/notepod-ui.html`。

---

## 关键约定（实现前先读）

- **DRY / YAGNI / TDD / 频繁提交**。核心逻辑（解析器、序列化器、store reducer）严格 TDD；纯视觉组件采用「实现 + 冒烟测试 + 人工核对」。
- **Markdown 真相源**：`<!-- node: ... -->` 注释存机器可解析的 meta，正文小标题存语义内容。序列化必须**幂等**：`serialize(parse(serialize(p))) === serialize(p)`。
- **ID 生成**：`crypto.randomUUID()`，Project id 形如 `project-<slug>-<8位uuid>`，Node id 形如 `node-<8位uuid>`。
- **存储根目录**：`process.env.NOTEPOD_DIR` 或默认 `~/notepod`（用 `os.homedir()`）。
- 每个 Task 结束都 commit。提交信息用英文 `feat:/test:/chore:` 前缀。

---

## Task 0: 仓库初始化与 Git

**Files:**
- Create: `package.json`, `.gitignore`, `tsconfig.base.json`

**Step 1: 初始化 git 与根 package.json**

Run:
```bash
cd /Users/bytedance/lab_workspace/notepod
git init
npm init -y
```

**Step 2: 配置 workspaces 与脚本**

把根 `package.json` 改为：
```json
{
  "name": "notepod",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "workspaces": ["shared", "server", "web"],
  "scripts": {
    "dev": "concurrently -n server,web -c blue,green \"npm:dev:server\" \"npm:dev:web\"",
    "dev:server": "npm -w server run dev",
    "dev:web": "npm -w web run dev",
    "build": "npm -w shared run build && npm -w server run build && npm -w web run build",
    "test": "npm -w shared run test --if-present && npm -w server run test && npm -w web run test"
  },
  "devDependencies": {
    "concurrently": "^9.1.0",
    "typescript": "^5.6.0"
  }
}
```

**Step 3: 创建 `.gitignore`**

```
node_modules/
dist/
*.log
.DS_Store
.notepod-data/
```

**Step 4: 创建 `tsconfig.base.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "declaration": true
  }
}
```

**Step 5: Commit**

```bash
git add -A
git commit -m "chore: init notepod monorepo with npm workspaces"
```

---

## Task 1: shared 包 —— 领域类型

**Files:**
- Create: `shared/package.json`, `shared/tsconfig.json`, `shared/src/types.ts`, `shared/src/index.ts`

**Step 1: `shared/package.json`**

```json
{
  "name": "@notepod/shared",
  "version": "0.0.0",
  "type": "module",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "scripts": { "build": "tsc -p tsconfig.json" },
  "devDependencies": { "typescript": "^5.6.0" }
}
```

**Step 2: `shared/tsconfig.json`**

```json
{
  "extends": "../tsconfig.base.json",
  "compilerOptions": { "outDir": "dist", "rootDir": "src" },
  "include": ["src"]
}
```

**Step 3: `shared/src/types.ts`** —— 完整类型

```ts
export type Priority = 'urgent' | 'high' | 'normal' | 'low';
export type NodeStatus = 'todo' | 'doing' | 'done';
export type ProjectStatus = 'active' | 'done' | 'archived';

export const PRIORITIES: Priority[] = ['urgent', 'high', 'normal', 'low'];
export const PRIORITY_COLOR: Record<Priority, string> = {
  urgent: '#ef4444', high: '#f59e0b', normal: '#3b82f6', low: '#9ca3af',
};
export const PRIORITY_LABEL: Record<Priority, string> = {
  urgent: '紧急', high: '高', normal: '普通', low: '低',
};
export const STATUS_LABEL: Record<NodeStatus, string> = {
  todo: '待办', doing: '进行中', done: '已完成',
};

export interface TodoItem { text: string; done: boolean; }

export interface NodeBrief { what: string; approach: string; goal: string; }

export interface TaskNode {
  id: string;
  title: string;
  status: NodeStatus;
  priority: Priority;
  order: number;
  group: string;   // '' = 独立节点
  ddl: string;     // '' 或 'YYYY-MM-DD'
  brief: NodeBrief; // markdown 文本
  todos: TodoItem[];
  progress: string; // markdown
  results: string;  // markdown（链接/笔记列表）
}

export interface Project {
  id: string;
  title: string;
  status: ProjectStatus;
  priority: Priority;
  created: string;  // 'YYYY-MM-DD'
  updated: string;  // 'YYYY-MM-DD'
  tags: string[];
  overview: string; // # 标题下的项目级说明
  nodes: TaskNode[];
}

export interface ProjectSummary {
  id: string; title: string; status: ProjectStatus;
  nodeCount: number; doneCount: number;
}
```

**Step 4: `shared/src/index.ts`**

```ts
export * from './types.js';
```

**Step 5: Commit**

```bash
npm install
git add -A
git commit -m "feat(shared): add domain types for Project/Node"
```

---

## Task 2: server 包脚手架 + Vitest

**Files:**
- Create: `server/package.json`, `server/tsconfig.json`, `server/vitest.config.ts`, `server/src/index.ts`

**Step 1: `server/package.json`**

```json
{
  "name": "server",
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc -p tsconfig.json",
    "start": "node dist/index.js",
    "test": "vitest run"
  },
  "dependencies": {
    "@notepod/shared": "*",
    "fastify": "^5.1.0",
    "@fastify/cors": "^10.0.1",
    "gray-matter": "^4.0.3"
  },
  "devDependencies": {
    "tsx": "^4.19.0",
    "typescript": "^5.6.0",
    "vitest": "^2.1.0"
  }
}
```

**Step 2: `server/tsconfig.json`**

```json
{
  "extends": "../tsconfig.base.json",
  "compilerOptions": { "outDir": "dist", "rootDir": "src" },
  "include": ["src"]
}
```

**Step 3: `server/vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { environment: 'node', include: ['src/**/*.test.ts'] } });
```

**Step 4: 占位 `server/src/index.ts`**

```ts
console.log('notepod server placeholder');
```

**Step 5: 安装并 Commit**

Run:
```bash
npm install
```
```bash
git add -A
git commit -m "chore(server): scaffold fastify server package with vitest"
```

---

## Task 3: Node meta 注释 —— 解析 + 序列化（TDD）

**Files:**
- Create: `server/src/markdown/meta.ts`, `server/src/markdown/meta.test.ts`

**Step 1: 写失败测试 `server/src/markdown/meta.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { parseNodeMeta, serializeNodeMeta } from './meta.js';

describe('node meta comment', () => {
  it('parses a full meta comment', () => {
    const c = '<!-- node: id=node-1 status=doing priority=urgent order=2 group=g1 ddl=2026-06-10 -->';
    expect(parseNodeMeta(c)).toEqual({
      id: 'node-1', status: 'doing', priority: 'urgent', order: 2, group: 'g1', ddl: '2026-06-10',
    });
  });

  it('parses empty group and ddl', () => {
    const c = '<!-- node: id=node-2 status=todo priority=normal order=1 group= ddl= -->';
    expect(parseNodeMeta(c)).toEqual({
      id: 'node-2', status: 'todo', priority: 'normal', order: 1, group: '', ddl: '',
    });
  });

  it('serialize then parse is identity', () => {
    const meta = { id: 'node-3', status: 'done', priority: 'low', order: 5, group: '', ddl: '2026-07-01' } as const;
    expect(parseNodeMeta(serializeNodeMeta(meta))).toEqual(meta);
  });
});
```

**Step 2: 跑测试确认失败**

Run: `npm -w server test -- meta`
Expected: FAIL（`parseNodeMeta is not a function`）

**Step 3: 实现 `server/src/markdown/meta.ts`**

```ts
import type { NodeStatus, Priority } from '@notepod/shared';

export interface NodeMeta {
  id: string; status: NodeStatus; priority: Priority; order: number; group: string; ddl: string;
}

const META_RE = /<!--\s*node:\s*(.*?)\s*-->/;

export function parseNodeMeta(comment: string): NodeMeta {
  const m = comment.match(META_RE);
  if (!m) throw new Error('invalid node meta comment');
  const kv: Record<string, string> = {};
  for (const pair of m[1].split(/\s+/)) {
    const eq = pair.indexOf('=');
    if (eq === -1) continue;
    kv[pair.slice(0, eq)] = pair.slice(eq + 1);
  }
  return {
    id: kv.id ?? '',
    status: (kv.status as NodeStatus) ?? 'todo',
    priority: (kv.priority as Priority) ?? 'normal',
    order: Number(kv.order ?? 0),
    group: kv.group ?? '',
    ddl: kv.ddl ?? '',
  };
}

export function serializeNodeMeta(m: NodeMeta): string {
  return `<!-- node: id=${m.id} status=${m.status} priority=${m.priority} order=${m.order} group=${m.group} ddl=${m.ddl} -->`;
}
```

**Step 4: 跑测试确认通过**

Run: `npm -w server test -- meta`
Expected: PASS（3 passed）

**Step 5: Commit**

```bash
git add -A
git commit -m "feat(server): node meta comment parse/serialize"
```

---

## Task 4: Project Markdown 序列化（TDD）

**Files:**
- Create: `server/src/markdown/serialize.ts`, `server/src/markdown/serialize.test.ts`
- Create (测试夹具): `server/src/markdown/fixtures.ts`

**Step 1: 测试夹具 `server/src/markdown/fixtures.ts`**

```ts
import type { Project } from '@notepod/shared';

export const sampleProject: Project = {
  id: 'project-ai-writer-1234abcd',
  title: 'AI 写作助手',
  status: 'active',
  priority: 'high',
  created: '2026-05-29',
  updated: '2026-05-29',
  tags: ['产品', '副业'],
  overview: 'Project 级目标 / 背景说明',
  nodes: [
    {
      id: 'node-aaaa1111', title: '调研竞品', status: 'done', priority: 'high',
      order: 1, group: '', ddl: '',
      brief: { what: '摸清竞品能力。', approach: '横向对比。', goal: '产出一页结论。' },
      todos: [{ text: '列出 5 个竞品', done: true }, { text: '整理定价表', done: false }],
      progress: '竞品普遍中文长文弱。',
      results: '- [竞品对比表](https://example.com/sheet)',
    },
    {
      id: 'node-bbbb2222', title: '设计数据模型', status: 'doing', priority: 'urgent',
      order: 2, group: '', ddl: '2026-06-10',
      brief: { what: '确定数据如何组织成文件。', approach: '对比三方案。', goal: '可无损往返。' },
      todos: [],
      progress: '',
      results: '',
    },
  ],
};
```

**Step 2: 写失败测试 `server/src/markdown/serialize.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { serializeProject } from './serialize.js';
import { sampleProject } from './fixtures.js';

describe('serializeProject', () => {
  it('emits frontmatter with project metadata', () => {
    const md = serializeProject(sampleProject);
    expect(md).toContain('id: project-ai-writer-1234abcd');
    expect(md).toContain('title: AI 写作助手');
    expect(md).toContain('status: active');
    expect(md).toMatch(/tags:\s*\n\s*- 产品\n\s*- 副业/);
  });

  it('emits project title heading and overview blockquote', () => {
    const md = serializeProject(sampleProject);
    expect(md).toContain('# AI 写作助手');
    expect(md).toContain('> Project 级目标 / 背景说明');
  });

  it('emits each node as ## heading + meta comment + 6 sections', () => {
    const md = serializeProject(sampleProject);
    expect(md).toContain('## 调研竞品');
    expect(md).toContain('<!-- node: id=node-aaaa1111 status=done priority=high order=1 group= ddl= -->');
    expect(md).toContain('### 要做什么');
    expect(md).toContain('### 思路 & 可参考方案');
    expect(md).toContain('### 目标 & 成功标准');
    expect(md).toContain('### ToDo');
    expect(md).toContain('### 进展记录');
    expect(md).toContain('### 结果产出');
  });

  it('emits todos as checkbox list', () => {
    const md = serializeProject(sampleProject);
    expect(md).toContain('- [x] 列出 5 个竞品');
    expect(md).toContain('- [ ] 整理定价表');
  });

  it('orders nodes by order field', () => {
    const md = serializeProject(sampleProject);
    expect(md.indexOf('## 调研竞品')).toBeLessThan(md.indexOf('## 设计数据模型'));
  });
});
```

**Step 3: 跑测试确认失败**

Run: `npm -w server test -- serialize`
Expected: FAIL

**Step 4: 实现 `server/src/markdown/serialize.ts`**

```ts
import matter from 'gray-matter';
import type { Project, TaskNode, TodoItem } from '@notepod/shared';
import { serializeNodeMeta } from './meta.js';

function serializeTodos(todos: TodoItem[]): string {
  if (!todos.length) return '';
  return todos.map(t => `- [${t.done ? 'x' : ' '}] ${t.text}`).join('\n');
}

function serializeNode(n: TaskNode): string {
  const meta = serializeNodeMeta({
    id: n.id, status: n.status, priority: n.priority, order: n.order, group: n.group, ddl: n.ddl,
  });
  const sec = (title: string, body: string) => `### ${title}\n${body.trim()}\n`;
  return [
    `## ${n.title}`,
    meta,
    '',
    sec('要做什么', n.brief.what),
    sec('思路 & 可参考方案', n.brief.approach),
    sec('目标 & 成功标准', n.brief.goal),
    sec('ToDo', serializeTodos(n.todos)),
    sec('进展记录', n.progress),
    sec('结果产出', n.results),
  ].join('\n');
}

export function serializeProject(p: Project): string {
  const body = [
    `# ${p.title}`,
    p.overview.trim() ? `> ${p.overview.trim()}` : '',
    '',
    ...[...p.nodes].sort((a, b) => a.order - b.order).map(serializeNode),
  ].filter((x, i) => !(x === '' && i > 1)).join('\n');

  const fm = {
    id: p.id, title: p.title, status: p.status, priority: p.priority,
    created: p.created, updated: p.updated, tags: p.tags,
  };
  return matter.stringify('\n' + body + '\n', fm);
}
```

**Step 5: 跑测试确认通过**

Run: `npm -w server test -- serialize`
Expected: PASS

**Step 6: Commit**

```bash
git add -A
git commit -m "feat(server): serialize Project to project.md"
```

---

## Task 5: Project Markdown 解析（TDD）

**Files:**
- Create: `server/src/markdown/parse.ts`, `server/src/markdown/parse.test.ts`

**Step 1: 写失败测试 `server/src/markdown/parse.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { parseProject } from './parse.js';
import { serializeProject } from './serialize.js';
import { sampleProject } from './fixtures.js';

describe('parseProject', () => {
  it('round-trips a project (parse(serialize(p)) deep-equals p)', () => {
    const md = serializeProject(sampleProject);
    expect(parseProject(md)).toEqual(sampleProject);
  });

  it('serialize is idempotent', () => {
    const md = serializeProject(sampleProject);
    expect(serializeProject(parseProject(md))).toBe(md);
  });

  it('reads frontmatter fields', () => {
    const p = parseProject(serializeProject(sampleProject));
    expect(p.title).toBe('AI 写作助手');
    expect(p.tags).toEqual(['产品', '副业']);
    expect(p.priority).toBe('high');
  });

  it('parses node meta and todos', () => {
    const p = parseProject(serializeProject(sampleProject));
    const n = p.nodes.find(x => x.id === 'node-aaaa1111')!;
    expect(n.status).toBe('done');
    expect(n.todos).toEqual([
      { text: '列出 5 个竞品', done: true },
      { text: '整理定价表', done: false },
    ]);
    expect(n.brief.what).toBe('摸清竞品能力。');
  });
});
```

**Step 2: 跑测试确认失败**

Run: `npm -w server test -- parse`
Expected: FAIL

**Step 3: 实现 `server/src/markdown/parse.ts`**

```ts
import matter from 'gray-matter';
import type { Project, TaskNode, TodoItem, ProjectStatus, Priority } from '@notepod/shared';
import { parseNodeMeta } from './meta.js';

const TODO_RE = /^- \[( |x)\] (.*)$/;

function parseTodos(block: string): TodoItem[] {
  const out: TodoItem[] = [];
  for (const line of block.split('\n')) {
    const m = line.match(TODO_RE);
    if (m) out.push({ done: m[1] === 'x', text: m[2] });
  }
  return out;
}

/** 把一个 node 块（不含 '## ' 标题行）按 '### ' 小标题切成 map */
function splitSections(body: string): Record<string, string> {
  const sections: Record<string, string> = {};
  const parts = body.split(/^### /m);
  for (const part of parts) {
    const nl = part.indexOf('\n');
    if (nl === -1) continue;
    const title = part.slice(0, nl).trim();
    const content = part.slice(nl + 1).trim();
    if (title) sections[title] = content;
  }
  return sections;
}

function parseNode(title: string, body: string): TaskNode {
  const metaLine = body.split('\n').find(l => l.includes('<!-- node:')) ?? '';
  const meta = parseNodeMeta(metaLine);
  const sections = splitSections(body);
  return {
    id: meta.id, title, status: meta.status, priority: meta.priority,
    order: meta.order, group: meta.group, ddl: meta.ddl,
    brief: {
      what: sections['要做什么'] ?? '',
      approach: sections['思路 & 可参考方案'] ?? '',
      goal: sections['目标 & 成功标准'] ?? '',
    },
    todos: parseTodos(sections['ToDo'] ?? ''),
    progress: sections['进展记录'] ?? '',
    results: sections['结果产出'] ?? '',
  };
}

export function parseProject(md: string): Project {
  const { data, content } = matter(md);
  // 用 '## ' 切分：第一段是 project 头（# 标题 + > overview），其余是 nodes
  const blocks = content.split(/^## /m);
  const header = blocks[0];
  const overviewMatch = header.match(/^> (.*)$/m);
  const overview = overviewMatch ? overviewMatch[1].trim() : '';

  const nodes: TaskNode[] = blocks.slice(1).map(block => {
    const nl = block.indexOf('\n');
    const title = block.slice(0, nl).trim();
    return parseNode(title, block.slice(nl + 1));
  }).sort((a, b) => a.order - b.order);

  return {
    id: String(data.id ?? ''),
    title: String(data.title ?? ''),
    status: (data.status as ProjectStatus) ?? 'active',
    priority: (data.priority as Priority) ?? 'normal',
    created: String(data.created ?? ''),
    updated: String(data.updated ?? ''),
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    overview,
    nodes,
  };
}
```

**Step 4: 跑测试确认通过**

Run: `npm -w server test -- parse`
Expected: PASS。**若 round-trip 不等，先修序列化/解析直到两个方向都吻合**（这是核心契约）。

**Step 5: Commit**

```bash
git add -A
git commit -m "feat(server): parse project.md back to Project (round-trip safe)"
```

---

## Task 6: 存储层 —— 文件夹读写（TDD）

**Files:**
- Create: `server/src/storage.ts`, `server/src/storage.test.ts`

**Step 1: 写失败测试 `server/src/storage.test.ts`**

```ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStorage } from './storage.js';
import { sampleProject } from './markdown/fixtures.js';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'notepod-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe('storage', () => {
  it('writes a project to <root>/<id>/project.md and reads it back', async () => {
    const s = createStorage(dir);
    await s.writeProject(sampleProject);
    const got = await s.readProject(sampleProject.id);
    expect(got.title).toBe('AI 写作助手');
    expect(got.nodes).toHaveLength(2);
  });

  it('lists project summaries with done counts', async () => {
    const s = createStorage(dir);
    await s.writeProject(sampleProject);
    const list = await s.listProjects();
    expect(list).toEqual([
      { id: sampleProject.id, title: 'AI 写作助手', status: 'active', nodeCount: 2, doneCount: 1 },
    ]);
  });
});
```

**Step 2: 跑测试确认失败**

Run: `npm -w server test -- storage`
Expected: FAIL

**Step 3: 实现 `server/src/storage.ts`**

```ts
import { readFile, writeFile, mkdir, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { Project, ProjectSummary } from '@notepod/shared';
import { parseProject } from './markdown/parse.js';
import { serializeProject } from './markdown/serialize.js';

export function createStorage(root: string) {
  const fileOf = (id: string) => join(root, id, 'project.md');

  async function writeProject(p: Project): Promise<void> {
    await mkdir(join(root, p.id), { recursive: true });
    await writeFile(fileOf(p.id), serializeProject(p), 'utf8');
  }

  async function readProject(id: string): Promise<Project> {
    return parseProject(await readFile(fileOf(id), 'utf8'));
  }

  async function listProjects(): Promise<ProjectSummary[]> {
    await mkdir(root, { recursive: true });
    const entries = await readdir(root, { withFileTypes: true });
    const out: ProjectSummary[] = [];
    for (const e of entries) {
      if (!e.isDirectory()) continue;
      try {
        const p = await readProject(e.name);
        out.push({
          id: p.id, title: p.title, status: p.status,
          nodeCount: p.nodes.length,
          doneCount: p.nodes.filter(n => n.status === 'done').length,
        });
      } catch { /* 跳过非法目录 */ }
    }
    return out;
  }

  async function mtimeOf(id: string): Promise<number> {
    try { return (await stat(fileOf(id))).mtimeMs; } catch { return 0; }
  }

  return { root, writeProject, readProject, listProjects, mtimeOf };
}

export type Storage = ReturnType<typeof createStorage>;
```

**Step 4: 跑测试确认通过**

Run: `npm -w server test -- storage`
Expected: PASS

**Step 5: Commit**

```bash
git add -A
git commit -m "feat(server): folder-based storage (write/read/list projects)"
```

---

## Task 7: Fastify API（TDD via inject）

**Files:**
- Create: `server/src/app.ts`, `server/src/app.test.ts`
- Modify: `server/src/index.ts`

**Step 1: 写失败测试 `server/src/app.test.ts`**

```ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildApp } from './app.js';
import { createStorage } from './storage.js';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'notepod-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe('API', () => {
  it('POST /api/pods creates a project, GET /api/pods lists it', async () => {
    const app = buildApp(createStorage(dir));
    const create = await app.inject({ method: 'POST', url: '/api/pods', payload: { title: '新项目' } });
    expect(create.statusCode).toBe(201);
    const created = create.json();
    expect(created.title).toBe('新项目');
    expect(created.id).toMatch(/^project-/);

    const list = await app.inject({ method: 'GET', url: '/api/pods' });
    expect(list.json()).toHaveLength(1);
  });

  it('PUT /api/pods/:id persists changes', async () => {
    const app = buildApp(createStorage(dir));
    const created = (await app.inject({ method: 'POST', url: '/api/pods', payload: { title: 'P' } })).json();
    created.title = '改名了';
    const put = await app.inject({ method: 'PUT', url: `/api/pods/${created.id}`, payload: created });
    expect(put.statusCode).toBe(200);
    const got = (await app.inject({ method: 'GET', url: `/api/pods/${created.id}` })).json();
    expect(got.title).toBe('改名了');
  });
});
```

**Step 2: 跑测试确认失败**

Run: `npm -w server test -- app`
Expected: FAIL

**Step 3: 实现 `server/src/app.ts`**

```ts
import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import { randomUUID } from 'node:crypto';
import type { Project } from '@notepod/shared';
import type { Storage } from './storage.js';

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9一-龥]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'project';
}
function today(): string { return new Date().toISOString().slice(0, 10); }

export function buildApp(storage: Storage): FastifyInstance {
  const app = Fastify({ logger: false });
  app.register(cors, { origin: true });

  app.get('/api/pods', async () => storage.listProjects());

  app.get('/api/pods/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    try { return await storage.readProject(id); }
    catch { return reply.code(404).send({ error: 'not found' }); }
  });

  app.post('/api/pods', async (req, reply) => {
    const { title } = (req.body as { title?: string }) ?? {};
    const t = title?.trim() || '未命名项目';
    const project: Project = {
      id: `project-${slug(t)}-${randomUUID().slice(0, 8)}`,
      title: t, status: 'active', priority: 'normal',
      created: today(), updated: today(), tags: [], overview: '', nodes: [],
    };
    await storage.writeProject(project);
    return reply.code(201).send(project);
  });

  app.put('/api/pods/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const project = req.body as Project;
    if (project.id !== id) return reply.code(400).send({ error: 'id mismatch' });
    project.updated = today();
    await storage.writeProject(project);
    return reply.send({ ok: true });
  });

  return app;
}
```

**Step 4: 实现入口 `server/src/index.ts`**

```ts
import { homedir } from 'node:os';
import { join } from 'node:path';
import { buildApp } from './app.js';
import { createStorage } from './storage.js';

const root = process.env.NOTEPOD_DIR ?? join(homedir(), 'notepod');
const app = buildApp(createStorage(root));
const port = Number(process.env.PORT ?? 5174);
app.listen({ port, host: '127.0.0.1' }).then(() => {
  console.log(`notepod server on http://127.0.0.1:${port}  data=${root}`);
});
```

**Step 5: 跑测试确认通过 + 手动起服务**

Run: `npm -w server test -- app`
Expected: PASS
Run: `npm -w server run dev`（另开终端 `curl http://127.0.0.1:5174/api/pods` 应返回 `[]`，Ctrl-C 退出）

**Step 6: Commit**

```bash
git add -A
git commit -m "feat(server): fastify API for pods (list/get/create/update)"
```

---

## Task 8: web 包脚手架（Vite + React + TS）

**Files:**
- Create: `web/` 经 Vite 模板生成，随后改 `web/package.json`、`web/vite.config.ts`

**Step 1: 用 Vite 生成 web 包**

Run:
```bash
npm create vite@latest web -- --template react-ts
```

**Step 2: 改 `web/package.json`** —— 加依赖与 vitest

```json
{
  "name": "web",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "test": "vitest run"
  },
  "dependencies": {
    "@notepod/shared": "*",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "zustand": "^5.0.0",
    "@dnd-kit/core": "^6.1.0",
    "@dnd-kit/sortable": "^8.0.0",
    "@dnd-kit/utilities": "^3.2.2",
    "@tiptap/react": "^2.8.0",
    "@tiptap/starter-kit": "^2.8.0",
    "tiptap-markdown": "^0.8.10"
  },
  "devDependencies": {
    "@testing-library/react": "^16.0.1",
    "@testing-library/jest-dom": "^6.5.0",
    "@vitejs/plugin-react": "^4.3.0",
    "jsdom": "^25.0.0",
    "typescript": "^5.6.0",
    "vite": "^5.4.0",
    "vitest": "^2.1.0"
  }
}
```

**Step 3: 配置 `web/vite.config.ts`**（代理 /api 到后端 + vitest）

```ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:5174' } },
  test: { environment: 'jsdom', globals: true, setupFiles: './src/test/setup.ts' },
});
```

**Step 4: `web/src/test/setup.ts`**

```ts
import '@testing-library/jest-dom';
```

**Step 5: 安装并 Commit**

Run: `npm install`
```bash
git add -A
git commit -m "chore(web): scaffold vite+react+ts with deps and vitest"
```

---

## Task 9: API client + Zustand store（TDD store reducer 逻辑）

**Files:**
- Create: `web/src/api.ts`, `web/src/store.ts`, `web/src/store.test.ts`

**Step 1: `web/src/api.ts`**

```ts
import type { Project, ProjectSummary } from '@notepod/shared';

export const api = {
  list: () => fetch('/api/pods').then(r => r.json() as Promise<ProjectSummary[]>),
  get: (id: string) => fetch(`/api/pods/${id}`).then(r => r.json() as Promise<Project>),
  create: (title: string) =>
    fetch('/api/pods', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title }) })
      .then(r => r.json() as Promise<Project>),
  update: (p: Project) =>
    fetch(`/api/pods/${p.id}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(p) }),
};
```

**Step 2: 写失败测试 `web/src/store.test.ts`**（纯 reducer 逻辑，不碰网络）

```ts
import { describe, it, expect } from 'vitest';
import { reorderNodes, applyNodePatch, toggleTodo } from './store.js';
import type { Project } from '@notepod/shared';

const base: Project = {
  id: 'p1', title: 'P', status: 'active', priority: 'normal',
  created: '2026-05-29', updated: '2026-05-29', tags: [], overview: '',
  nodes: [
    { id: 'a', title: 'A', status: 'todo', priority: 'normal', order: 1, group: '', ddl: '', brief: { what: '', approach: '', goal: '' }, todos: [{ text: 't', done: false }], progress: '', results: '' },
    { id: 'b', title: 'B', status: 'todo', priority: 'low', order: 2, group: '', ddl: '', brief: { what: '', approach: '', goal: '' }, todos: [], progress: '', results: '' },
  ],
};

describe('store reducers', () => {
  it('reorderNodes moves a node and renumbers order', () => {
    const p = reorderNodes(base, 0, 1);
    expect(p.nodes.map(n => n.id)).toEqual(['b', 'a']);
    expect(p.nodes.map(n => n.order)).toEqual([1, 2]);
  });

  it('applyNodePatch updates a single node immutably', () => {
    const p = applyNodePatch(base, 'a', { priority: 'urgent' });
    expect(p.nodes.find(n => n.id === 'a')!.priority).toBe('urgent');
    expect(base.nodes[0].priority).toBe('normal'); // 原对象不变
  });

  it('toggleTodo flips a todo done flag', () => {
    const p = toggleTodo(base, 'a', 0);
    expect(p.nodes.find(n => n.id === 'a')!.todos[0].done).toBe(true);
  });
});
```

**Step 3: 跑测试确认失败**

Run: `npm -w web test -- store`
Expected: FAIL

**Step 4: 实现 `web/src/store.ts`**（纯函数 + zustand store）

```ts
import { create } from 'zustand';
import type { Project, TaskNode, Priority, NodeStatus, ProjectSummary } from '@notepod/shared';
import { api } from './api.js';

// ---- 纯 reducer（可单测）----
export function reorderNodes(p: Project, from: number, to: number): Project {
  const nodes = [...p.nodes];
  const [m] = nodes.splice(from, 1);
  nodes.splice(to, 0, m);
  return { ...p, nodes: nodes.map((n, i) => ({ ...n, order: i + 1 })) };
}
export function applyNodePatch(p: Project, nodeId: string, patch: Partial<TaskNode>): Project {
  return { ...p, nodes: p.nodes.map(n => (n.id === nodeId ? { ...n, ...patch } : n)) };
}
export function toggleTodo(p: Project, nodeId: string, idx: number): Project {
  return applyNodePatch(p, nodeId, {
    todos: p.nodes.find(n => n.id === nodeId)!.todos.map((t, i) => (i === idx ? { ...t, done: !t.done } : t)),
  });
}

// ---- zustand store ----
interface State {
  summaries: ProjectSummary[];
  current: Project | null;
  selectedNodeId: string | null;
  loadList: () => Promise<void>;
  openProject: (id: string) => Promise<void>;
  createProject: (title: string) => Promise<void>;
  selectNode: (id: string) => void;
  mutate: (fn: (p: Project) => Project) => void; // 改 current 并防抖保存
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

export const useStore = create<State>((set, get) => ({
  summaries: [],
  current: null,
  selectedNodeId: null,
  loadList: async () => set({ summaries: await api.list() }),
  openProject: async (id) => {
    const p = await api.get(id);
    set({ current: p, selectedNodeId: p.nodes[0]?.id ?? null });
  },
  createProject: async (title) => {
    const p = await api.create(title);
    await get().loadList();
    set({ current: p, selectedNodeId: null });
  },
  selectNode: (id) => set({ selectedNodeId: id }),
  mutate: (fn) => {
    const cur = get().current;
    if (!cur) return;
    const next = fn(cur);
    set({ current: next });
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { api.update(next).then(() => get().loadList()); }, 500);
  },
}));

export type { Priority, NodeStatus };
```

**Step 5: 跑测试确认通过**

Run: `npm -w web test -- store`
Expected: PASS

**Step 6: Commit**

```bash
git add -A
git commit -m "feat(web): api client + zustand store with pure reducers (tested)"
```

---

## Task 10: 设计令牌 + 全局样式

**Files:**
- Create: `web/src/styles.css`
- Modify: `web/src/main.tsx`（引入 styles.css，移除模板默认样式）

**Step 1:** 把 `mockup/notepod-ui.html` 中 `<style>` 内的 CSS 提取到 `web/src/styles.css`（含 `:root` 令牌、三列布局、nav、brief-field、todo、results 等）。删除 Vite 模板的 `App.css`/`index.css` 引用。

**Step 2:** `web/src/main.tsx` 顶部 `import './styles.css';`，渲染 `<App />`。

**Step 3: 人工核对**：`npm run dev`，页面应出现基础样式（暂时空白可接受）。

**Step 4: Commit**

```bash
git add -A
git commit -m "feat(web): port design tokens and global styles from mockup"
```

---

## Task 11: 应用骨架 —— 顶栏 + 三列布局

**Files:**
- Create: `web/src/components/TopBar.tsx`, `web/src/App.tsx`（覆盖模板）
- Create: `web/src/App.test.tsx`

**Step 1: 写冒烟测试 `web/src/App.test.tsx`**

```tsx
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import App from './App.js';

vi.mock('./api.js', () => ({ api: {
  list: () => Promise.resolve([]), get: vi.fn(), create: vi.fn(), update: vi.fn(),
}}));

describe('App shell', () => {
  it('renders top bar with Notepod brand and storage path', async () => {
    render(<App />);
    expect(screen.getByText('Note')).toBeInTheDocument();
    expect(screen.getByText(/存储路径/)).toBeInTheDocument();
  });
});
```

**Step 2: 跑测试确认失败** — Run: `npm -w web test -- App` → FAIL

**Step 3: 实现 `TopBar.tsx` 与 `App.tsx`**（三列 grid：Nav | DetailLeft | DetailRight，结构对应 mockup；此任务先放占位 div，后续任务填充）。`App` 在 `useEffect` 调 `loadList()`。

**Step 4: 跑测试确认通过** — Run: `npm -w web test -- App` → PASS

**Step 5: Commit** — `git commit -m "feat(web): app shell with top bar and three-column layout"`

---

## Task 12: 左列导航 —— Project 列表 + Node 链

**Files:**
- Create: `web/src/components/Nav.tsx`, `web/src/components/NodeRow.tsx`
- Create: `web/src/components/Nav.test.tsx`

**Step 1: 写测试**：给定 store 中有一个含 2 个 node 的 project，`Nav` 渲染出 project 标题、`完成/总数` 计数、两个 NodeRow（标题 + 「要做什么」摘要 + `☑ x/y`）。点击 NodeRow 调 `selectNode`。

**Step 2: 跑测试确认失败**

**Step 3: 实现 `Nav.tsx` + `NodeRow.tsx`**：
- Project 行可折叠（本地 useState 或 store）。
- NodeRow：左侧色条 `PRIORITY_COLOR[priority]`、状态图标、标题、∥并行徽章、`☑ done/total`、DDL 徽章；第二行 `brief.what`（CSS `-webkit-line-clamp:2`）。
- `done` 状态加删除线类。

**Step 4: 跑测试确认通过**

**Step 5: 人工核对**：`npm run dev` + 后端起着，先 `curl -XPOST` 造一个项目或用 Task 16 的新建按钮，左列应正确渲染。

**Step 6: Commit** — `git commit -m "feat(web): nav with project list and node chain"`

---

## Task 13: 拖拽排序（dnd-kit）

**Files:**
- Modify: `web/src/components/Nav.tsx`（包 `DndContext` + `SortableContext`）
- Create: `web/src/components/SortableNodeRow.tsx`

**Step 1: 写测试**（逻辑层已在 store.test 覆盖 `reorderNodes`；此处加一个 `Nav` 集成测试或跳过，标注「拖拽交互以人工核对为准」）。

**Step 2: 实现**：用 `@dnd-kit/sortable` 的 `useSortable` 包裹 NodeRow；`onDragEnd` 计算 from/to 调 `mutate(p => reorderNodes(p, from, to))`。同一 Project 内排序。

**Step 3: 人工核对（关键）**：拖动 Node 改顺序 → 松手后顺序变化 → 切走再切回（或刷新）顺序保持（已落盘）。检查 `~/notepod/<id>/project.md` 里 `order` 已更新。

**Step 4: Commit** — `git commit -m "feat(web): drag-to-reorder nodes via dnd-kit"`

---

## Task 14: Node 头条 —— 状态 / 优先级 / DDL / 并行组

**Files:**
- Create: `web/src/components/NodeHeader.tsx`
- Create: `web/src/components/NodeHeader.test.tsx`

**Step 1: 写测试**：渲染选中 node 的标题；改优先级 select → 调 `mutate`/`applyNodePatch` 使该 node priority 变化；改状态、DDL 同理。

**Step 2: 跑测试确认失败**

**Step 3: 实现 `NodeHeader.tsx`**：面包屑 + 标题 + 状态/优先级/DDL/并行组的就地编辑控件；变更走 `mutate(p => applyNodePatch(p, nodeId, patch))`。优先级圆点用 `PRIORITY_COLOR`。

**Step 4: 跑测试确认通过**

**Step 5: 人工核对**：改优先级 → 左列色条即时变色；改 DDL → 左列 DDL 徽章更新；落盘正确。

**Step 6: Commit** — `git commit -m "feat(web): node header with inline status/priority/ddl editing"`

---

## Task 15: Node 详情 —— 构思三栏 + ToDoList + 进展记录 + 结果产出

**Files:**
- Create: `web/src/components/MarkdownEditor.tsx`（基于 Tiptap，可复用）
- Create: `web/src/components/DetailLeft.tsx`, `web/src/components/DetailRight.tsx`
- Create: `web/src/components/MarkdownEditor.test.tsx`

**Step 1: 写测试**（MarkdownEditor）：给定初始 markdown，渲染出文本；触发输入时回调 `onChange` 带新的 markdown 字符串（用 `tiptap-markdown` 的 `editor.storage.markdown.getMarkdown()`）。

**Step 2: 跑测试确认失败**

**Step 3: 实现**：
- `MarkdownEditor.tsx`：`useEditor({ extensions: [StarterKit, Markdown], content })`，`onUpdate` 时 `onChange(editor.storage.markdown.getMarkdown())`。debounce 交给 store 的 `mutate`。
- `DetailLeft.tsx`：
  - 💭 构思：三个 `MarkdownEditor` 分别绑 `brief.what / approach / goal`，各自 `mutate(p => applyNodePatch(p, id, { brief: { ...brief, what: v }}))`。旁边放 `✨ AI 帮我补全`（disabled + `后续` 角标）。
  - ☑ ToDoList：渲染 `todos`，复选框 `onChange` → `mutate(toggleTodo(...))`；底部「＋ 添加待办」追加空项。
  - 📝 进展记录：一个 `MarkdownEditor` 绑 `progress`。
- `DetailRight.tsx`：📦 结果产出 = 一个 `MarkdownEditor` 绑 `results`（链接/笔记）；下方放 dropzone 占位（`后续` 角标，不实现上传）。

**Step 4: 跑测试确认通过**

**Step 5: 人工核对**：编辑构思三栏/ToDo/进展/结果 → 内容 500ms 后落盘到 `project.md`，对照 §4 格式正确；勾选 ToDo → 左列 `☑ x/y` 与 Project 计数更新。

**Step 6: Commit** — `git commit -m "feat(web): node detail (brief/todo/progress/results) with markdown editors"`

---

## Task 16: 新建 Project / 新建 Node

**Files:**
- Modify: `web/src/components/Nav.tsx`（＋新建 Project / ＋新建 Node 按钮）
- Modify: `web/src/store.ts`（`addNode` action）

**Step 1: 写测试（store）**：`addNode` 给 current 追加一个默认 Node（status=todo, priority=normal, order=末尾+1, 空 brief/todos），并选中它。

**Step 2: 跑测试确认失败 → 实现 → 通过**

**Step 3:** Nav 中「＋新建 Project」弹输入框（prompt 或内联 input）调 `createProject`；「＋新建 Node」调 `addNode`。

**Step 4: 人工核对**：新建 Project → 出现在左列且生成 `~/notepod/<id>/project.md`；新建 Node → 追加到链尾并可编辑。

**Step 5: Commit** — `git commit -m "feat(web): create project and add node"`

---

## Task 17: mtime 外部改动检测（冲突提示）

**Files:**
- Modify: `server/src/app.ts`（`GET /api/pods/:id` 返回 `mtime`；`PUT` 接收 `baseMtime`，不一致返回 409）
- Modify: `web/src/store.ts`（保存 409 时提示重载）

**Step 1: 写测试（app）**：PUT 带过期 `baseMtime` → 409。

**Step 2: 跑测试确认失败 → 实现 → 通过**：`PUT` 比较 `storage.mtimeOf(id)` 与 body 的 `baseMtime`；前端 `openProject` 记录 mtime，`mutate` 保存时带上，遇 409 `confirm('文件已被外部修改，重新加载？')` → 重载。

**Step 3: Commit** — `git commit -m "feat: mtime-based external-change conflict guard"`

---

## Task 18: 端到端联调 + README + 验证

**Files:**
- Create: `README.md`

**Step 1:** 写 `README.md`：`npm install` → `npm run dev`（同时起 server:5174 与 web:5173）→ 打开 `http://localhost:5173`；说明数据目录 `~/notepod`（或 `NOTEPOD_DIR`）。

**Step 2: 完整人工验证清单**（对照设计文档 §6 交互）：
- [ ] 新建 Project，左列出现，磁盘生成 `project.md`
- [ ] 新建多个 Node，可点选、详情切换
- [ ] 拖拽改 Node 顺序并持久化
- [ ] 改优先级 → 左列色条即时变色
- [ ] 改状态 / DDL → 徽章同步、落盘
- [ ] 构思三栏 / ToDo / 进展 / 结果可编辑并落盘
- [ ] 勾 ToDo → 左列 `☑ x/y` 与 Project 完成计数更新
- [ ] 并行组（手动给两个 Node 设同一 group）→ 左列徽章表达
- [ ] `cat ~/notepod/<id>/project.md` 内容符合 §4 格式，且重启 App 后数据完整还原

**Step 3:** Run `npm test`（全仓测试全绿）。

**Step 4: Commit** — `git commit -m "docs: add README and finalize MVP"`

---

## 完成标准（MVP Done）

- `npm run dev` 一条命令起前后端；浏览器可完成「Project → Node」全流程编辑。
- 所有编辑实时落盘成符合设计文档格式的真实 `project.md`，可被 Claude/Codex 直接 `cat`。
- `parse ⇄ serialize` 往返无损（Task 5 测试为契约）。
- 全仓 `npm test` 通过。

## 后续阶段（不在本计划内）

P1 LLM 补全（`/api/llm` provider 无关代理）、P2 Today Focus、P3 Memory 汇总与附件上传。
