# Notepod 设计文档

> 日期：2026-05-29
> 状态：已确认，进入实现计划阶段
> 可交互原型：`mockup/notepod-ui.html`

## 1. 产品概述

Notepod 是一个**本地优先**的「Notebook + ToDoList + LLM」个人规划工具。核心目标：
**帮我快速记录「要做什么、思路是什么、有哪些方案可参考、最终目标收益是什么」，并把这些沉淀成可被 Claude/Codex 复用的个人 memory。**

产品的信息模型是「纵轴 × 横轴」：

- **纵轴**：一个项目（Project）线性拆分成的子任务串（Node 链），可拖拽排序、可并行、可调优先级。
- **横轴**：每个 Node 的详情——左侧是「构思 + 执行」，右侧是「结果产出」。

## 2. 命名术语

| 术语 | 含义 |
|---|---|
| **Notepod** | App 名 |
| **Project** | 顶层「一个事情 / 项目 / 规划」 |
| **Node** | Project 线性拆分出的子任务（纵轴节点） |

## 3. 产品形态与技术栈

- **形态**：本地优先的 Web 应用（SPA + 本地后端），`npm run dev` 一条命令起。
- **前端**：React + TypeScript + Vite。
  - 拖拽：dnd-kit
  - 富文本：Tiptap（支持 Markdown 序列化）
- **后端**：本地 Node 服务（Fastify），负责读写真实文件夹、解析/序列化 `.md`；后续承载 LLM 代理。
- **存储**：用户可配置的真实文件夹（默认 `~/notepod/`），落盘为真实 `.md` 文件，Claude/Codex 可直接 `cat` 消费。

```
浏览器 (React SPA)
   │  HTTP (localhost)
本地 Node 后端 (Fastify)
   │  ─ /api/pods        读写 .md
   │  ─ /api/llm   (P1)  provider 无关代理
   │  ─ /api/focus (P2)  Today Focus
   │  fs 读写
~/notepod/  ← 真实文件夹（可配置）
   └─ <project>/project.md      （完整文档，喂 LLM）
   └─ <project>/attachments/    （结果文件附件，P3）
```

## 4. 存储架构（方案 C）

- **一个 Project = 一个文件夹**。
- 文件夹内核心是一份 **`project.md`**：包含该 Project 的所有 Node，是「喂给 LLM 的完整文档」。
- 文件夹内 `attachments/` 子目录存放结果产出的文件附件（P3 启用，MVP 不做）。

### project.md 格式

顶部 frontmatter 存 Project 元数据；每个 Node 用二级标题 + 一行机器可解析的 meta 注释；Node 正文用约定的小标题承载各语义块。

```markdown
---
id: project-20260529-ai-writer
title: AI 写作助手
status: active            # active | done | archived
priority: high            # urgent | high | normal | low
created: 2026-05-29
updated: 2026-05-29
tags: [产品, 副业]
---

# AI 写作助手
> Project 级目标 / 背景说明

## 设计数据模型
<!-- node: id=node-002 status=doing priority=urgent order=2 group= ddl=2026-06-10 -->

### 要做什么
确定 Notepod 的数据怎么组织成文件，让 App 编辑与本地 .md 双向无损往返。

### 思路 & 可参考方案
对比三种方案……参考 Obsidian 的 frontmatter、Logseq 的块结构。

### 目标 & 成功标准
能稳定把一个 Project 序列化成可直接喂给 LLM 的 project.md，往返不丢信息。

### ToDo
- [x] 定义 frontmatter 字段
- [ ] 设计并行组表达

### 进展记录
（执行过程的时间线富文本，序列化为 Markdown）

### 结果产出
- [数据模型草案](attachments/schema-draft.md)
```

**解析约定：**

- `<!-- node: ... -->` 注释是**机器读写的真相源**；标题与正文供人和 LLM 阅读。保证 App 编辑 ↔ 文件双向无损往返。
- meta 字段：`id / status / priority / order / group / ddl`。
  - `order`：纵轴排序，拖拽即改。
  - `priority`：决定颜色（见 §7）。
  - `group`：为空=独立节点；多个 Node 写同一值=并行组。
  - `ddl`：截止日期，MVP 即落盘，P2 的 Today Focus 直接复用。
- Node 正文小标题固定为：`### 要做什么` / `### 思路 & 可参考方案` / `### 目标 & 成功标准` / `### ToDo` / `### 进展记录` / `### 结果产出`。

## 5. Node 信息架构（产品灵魂）

Node 的核心价值不是执行流水，而是对一件事的**构思**。Node 详情分四层语义：

**左列（占比 6）：**

1. **💭 构思**（置顶，最重）——快速想清楚这件事：
   - 🎯 **要做什么**（What）
   - 💡 **思路 & 可参考方案**（How / Options）
   - 🏁 **目标 & 成功标准**（Why / Success）
   - 旁边预留 **✨ AI 帮我补全** 入口（P1），让 LLM 读 Node + Project 上下文帮你补全/优化这三栏、建议拆解 ToDo。
2. **☑ ToDoList**——从构思里拆出的可执行项。
3. **📝 进展记录**——执行过程的时间线富文本（区别于「构思」）。

**右列（占比 4）：**

4. **📦 结果产出**——链接 / 笔记（MVP）；文件附件（P3）。

> 「构思」三栏采用**固定结构**而非自由富文本：更结构化、好扫读、且天然对 LLM 友好（P1 直接往这三栏填）。

## 6. UI / 交互规格

顶栏 + 三列布局：

```
顶栏：Notepod   [Today Focus(后续)]                 [⚙ 存储路径]
├── 列1 导航 (360px) ── 列2 Node详情·左 (6) ── 列3 Node详情·右 (4)
```

- **列1 导航**：Project 列表（可折叠，带 `完成/总数` 计数）+ 选中 Project 的 Node 链（纵轴）。
  - 每个 Node 两行：①拖拽把手 ⠿ · 状态图标 · 标题 · ∥并行徽章 · `☑ 2/4` 待办计数 · DDL 徽章；②「要做什么」摘要（最多两行）。
  - 左侧色条按优先级着色。拖拽排序（dnd-kit）。
- **Node 头条**（跨列2+3）：面包屑 + 标题 + 状态 / 优先级 / DDL / 并行组，均可在此就地修改，改完即写盘、左列同步。
- **列2**：构思（三栏）+ ToDoList + 进展记录。
- **列3**：结果产出。

**关键交互：**

- 拖拽改 Node 顺序 → 更新各 Node 的 `order` → 写盘。
- 改优先级 → 左列色条、头条圆点即时变色。
- 勾选 ToDo → 左列 Node 的 `☑ x/y` 计数与 Project 的 `完成/总数` 实时更新。
- 状态 `todo / doing / done`，done 的 Node 标题弱化（删除线 + 灰）。
- 并行组：同 `group` 的 Node 在左列用虚线括号 + `∥` 徽章表达（MVP 不做依赖图）。

## 7. 颜色规范（优先级）

| 优先级 | 颜色 | 色值 |
|---|---|---|
| urgent 紧急 | 红 | `#ef4444` |
| high 高 | 橙 | `#f59e0b` |
| normal 普通 | 蓝 | `#3b82f6` |
| low 低 | 灰 | `#9ca3af` |

## 8. 数据流

```
编辑 → 更新内存状态 → 防抖(~500ms) → 序列化 project.md → POST /api/pods/:id → 后端 fs 写盘
启动/切换 Project → GET /api/pods → 后端读文件夹 → 解析 .md → 还原状态树
```

- **真相源是文件**：启动/切换时从 `.md` 解析。
- **冲突处理（MVP 简化版）**：单用户单实例，整文件覆盖 + 写前比对 `mtime`；检测到外部改动则提示重载，避免互相覆盖。
- 富文本 ↔ Markdown 用 Tiptap 序列化，保证往返稳定。

## 9. 分期路线

| 阶段 | 内容 |
|---|---|
| **MVP（本次）** | Project/Node 双轴交互、三列布局、拖拽排序、优先级颜色、状态、DDL 字段、构思三栏、ToDoList、Tiptap 进展记录、结果链接、**实时写真实 project.md**、本地后端 + 可配置文件夹 |
| **P1** | LLM 辅助：创建/推进 Node 时调 LLM 补全构思三栏、拆解 ToDo、给成功标准（provider 无关代理，隐藏 API key） |
| **P2** | Today Focus：先程序检索「进行中 + 临近 DDL」的 Node，后续接 LLM 智能推荐 |
| **P3** | 个人 Memory 汇总：聚合所有 project.md 供 Claude/Codex 复用；结果产出附件上传 |

## 10. MVP 明确不做（YAGNI）

多用户 / 云同步、登录、复杂依赖图、附件上传、移动端、LLM 能力（全部留到后续阶段）。
