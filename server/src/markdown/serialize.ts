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
