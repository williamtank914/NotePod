import matter from 'gray-matter';
import type { Project, TaskNode, TodoItem } from '@notepod/shared';
import { serializeNodeMeta } from './meta.js';
import { SECTION_KEYS } from './sections.js';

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
    `## ${n.title.replace(/[\r\n]+/g, ' ').trim()}`,
    meta,
    '',
    sec(SECTION_KEYS.what, n.brief.what),
    sec(SECTION_KEYS.approach, n.brief.approach),
    sec(SECTION_KEYS.goal, n.brief.goal),
    sec(SECTION_KEYS.todo, serializeTodos(n.todos)),
    sec(SECTION_KEYS.progress, n.progress),
    sec(SECTION_KEYS.results, n.results),
  ].join('\n');
}

export function serializeProject(p: Project): string {
  // Collapse multiline overview to a single line (acceptable for MVP)
  const overviewLine = p.overview.replace(/\r?\n/g, ' ').trim();

  // Build the leading lines (title + optional overview) and node blocks separately
  // so the join logic is obvious and explicit.
  const leadingLines = [`# ${p.title}`];
  if (overviewLine) leadingLines.push(`> ${overviewLine}`);
  leadingLines.push(''); // blank line before first node (or end)

  const nodeBlocks = [...p.nodes]
    .sort((a, b) => a.order - b.order)
    .map(serializeNode);

  // Join leading lines with nodes. When there are nodes the trailing '' from
  // leadingLines produces exactly one blank line separator before the first
  // node block (which itself starts with "## …").
  const body = [...leadingLines, ...nodeBlocks].join('\n');

  const fm = {
    id: p.id, title: p.title, status: p.status, priority: p.priority,
    created: p.created, updated: p.updated, tags: p.tags,
  };
  return matter.stringify('\n' + body + '\n', fm);
}
