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
