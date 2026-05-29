# NierPod

NierPod 是一个**本地优先**的 Notebook + ToDoList 个人规划工具。以「Project → Node」双轴组织信息：纵轴将一个项目线性拆分为可拖拽排序的 Node 链（Project 列表本身也支持拖拽排序），横轴展开每个 Node 的「构思 + 执行 + 结果」三视图。所有富文本编辑区会自动识别 URL 并转为可点击链接（落盘为标准 Markdown 链接格式）。所有编辑实时落盘为真实的 `.md` 文件，可被 Claude / Codex 直接 `cat` 消费，无需任何导出或转换步骤。

> Project 的显示顺序保存在数据目录下的 `.notepod-order.json`，不写入各 `project.md`，因此排序不会污染喂给 LLM 的项目内容。

---

## 快速开始

```bash
npm install
npm run dev        # 同时启动后端 (127.0.0.1:5174) 和前端 (http://localhost:5173)
# 打开 http://localhost:5173
```

> Node.js >= 20 required。

---

## 数据目录

默认存储路径为 `~/notepod`，可通过环境变量自定义：

```bash
NOTEPOD_DIR=/path/to/my/data npm run dev
```

每个 Project 对应一个子目录，核心文件是 `project.md`：

```
~/notepod/
└── project-ai-writer-1234abcd/
    └── project.md
```

---

## 数据格式 (`project.md`)

文件由 **YAML frontmatter** + **Markdown body** 两部分组成。

```markdown
---
id: project-ai-writer-1234abcd
title: AI 写作助手
status: active          # active | done | paused
priority: high          # high | normal | low
created: '2026-05-29'
updated: '2026-05-29'
tags:
  - 产品
  - 副业
---

# AI 写作助手
> Project 级背景说明（overview）

## 调研竞品
<!-- node: id=node-aaaa1111 status=done priority=high order=1 group= ddl= -->

### 要做什么
列出 5 个主要竞品并分析其核心功能

### 思路 & 可参考方案
产品经理访谈 + G2/ProductHunt 榜单

### 目标 & 成功标准
输出竞品对比矩阵，覆盖定价、功能、目标用户三个维度

### ToDo
- [x] 列出 5 个竞品
- [ ] 整理定价表

### 进展记录
已完成竞品列表，定价表待整理

### 结果产出
竞品分析报告 v1.0 见 docs/competitive.md
```

**字段说明：**

| 层级 | 关键字段 |
|---|---|
| Frontmatter | `id` `title` `status` `priority` `created` `updated` `tags` |
| Node meta 注释 | `id` `status` `priority` `order` `group`（并行分组标识）`ddl`（截止日期 yyyy-mm-dd） |
| Node 六段落 | `要做什么` / `思路 & 可参考方案` / `目标 & 成功标准` / `ToDo` / `进展记录` / `结果产出` |

---

## 给 Claude / Codex 用

直接 `cat` 整个项目文件即可把所有上下文喂给 LLM：

```bash
cat ~/notepod/project-ai-writer-1234abcd/project.md
```

或一次性读取所有项目：

```bash
cat ~/notepod/*/project.md
```

无需任何额外导出，文件随编辑实时更新。

---

## 脚本

| 命令 | 说明 |
|---|---|
| `npm run dev` | 并发启动后端（:5174）+ 前端（:5173） |
| `npm run build` | 依次构建 shared → server → web |
| `npm test` | 运行 server + web 所有单元测试 |

---

## 项目结构

```
notepod/
├── shared/          # 公共 TypeScript 类型 (@notepod/shared)
├── server/          # Fastify 后端，端口 5174
│   └── src/
│       ├── app.ts           # REST API (/api/pods)
│       ├── storage.ts       # 文件读写
│       └── markdown/        # Markdown 序列化 / 解析
└── web/             # Vite + React 前端，端口 5173
    └── src/
        ├── store.ts         # Zustand 状态管理
        ├── api.ts           # API 客户端
        └── components/      # UI 组件
```

---

## 后续规划

详见 [`docs/plans/2026-05-29-notepod-design.md`](docs/plans/2026-05-29-notepod-design.md)：

- **P1** — LLM 补全：在 Node detail 面板内调用 Claude API，自动填充思路、拆解 ToDo。
- **P2** — Today Focus：跨 Project 汇聚今日到期 / 高优 Node，生成每日执行清单。
- **P3** — Memory：将历史 project.md 向量化，为新 Project 提供相关经验召回。
