import matter from 'gray-matter';
import type { Project, TaskNode, TodoItem, ProjectStatus, Priority } from '@notepod/shared';
import { parseNodeMeta } from './meta.js';
import { SECTION_KEYS, SECTION_ORDER } from './sections.js';

const TODO_RE = /^- \[( |x)\] (.*)$/;

/** Coerce frontmatter date values: JS Date → 'YYYY-MM-DD', anything else → String. */
const toDateStr = (v: unknown): string =>
  v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? '');

function parseTodos(block: string): TodoItem[] {
  const out: TodoItem[] = [];
  for (const line of block.split('\n')) {
    const m = line.match(TODO_RE);
    if (m) out.push({ done: m[1] === 'x', text: m[2] });
  }
  return out;
}

/** Set of known section titles for O(1) lookup */
const KNOWN_SECTION_SET = new Set<string>(SECTION_ORDER);

/**
 * Split the node body into its six canonical sections.
 *
 * Strategy: line-scan so that ONLY lines whose full text is
 * `### <known section title>` start a new section.  Any other `### Foo`
 * line (unknown heading typed inside a section body) stays in the current
 * section's content buffer.
 */
function splitSections(body: string): Record<string, string> {
  const buffers: Record<string, string[]> = {};
  let current: string | null = null;

  for (const line of body.split('\n')) {
    if (line.startsWith('### ')) {
      const candidate = line.slice(4); // everything after '### '
      if (KNOWN_SECTION_SET.has(candidate)) {
        current = candidate;
        if (!buffers[current]) buffers[current] = [];
        continue; // consume the heading line
      }
    }
    // Line is NOT a known section heading — append to current buffer
    if (current !== null) {
      buffers[current].push(line);
    }
    // Lines before the first known heading (meta comment, blank lines) are ignored
  }

  const sections: Record<string, string> = {};
  for (const key of SECTION_ORDER) {
    sections[key] = (buffers[key] ?? []).join('\n').trim();
  }
  return sections;
}

/**
 * Determine whether a raw `## …` block is a real task node.
 *
 * A block is a real node when the first non-empty line after the title line
 * contains a `<!-- node:` meta comment.  A `## Heading` typed inside a
 * section body (no following meta comment) must NOT be treated as a new node.
 */
function isRealNodeBlock(block: string): boolean {
  const lines = block.split('\n');
  // Skip the title line (index 0 is the title when we sliced after the `## `)
  // Actually `block` here is what comes after the `## ` prefix, so line 0 is
  // "title\nrest…" — we need to skip past the title line.
  // Wait — by the time isRealNodeBlock is called the block still has the title
  // as its first line.  Let's scan from line 1 onward.
  for (let i = 1; i < lines.length; i++) {
    const l = lines[i].trim();
    if (l === '') continue;
    return l.includes('<!-- node:');
  }
  return false;
}

function parseNode(title: string, body: string): TaskNode {
  const metaLine = body.split('\n').find(l => l.includes('<!-- node:')) ?? '';
  const meta = parseNodeMeta(metaLine);
  const sections = splitSections(body);
  return {
    id: meta.id, title, status: meta.status, priority: meta.priority,
    order: meta.order, group: meta.group, ddl: meta.ddl,
    brief: {
      what: sections[SECTION_KEYS.what] ?? '',
      approach: sections[SECTION_KEYS.approach] ?? '',
      goal: sections[SECTION_KEYS.goal] ?? '',
    },
    todos: parseTodos(sections[SECTION_KEYS.todo] ?? ''),
    progress: sections[SECTION_KEYS.progress] ?? '',
    results: sections[SECTION_KEYS.results] ?? '',
  };
}

export function parseProject(md: string): Project {
  const { data, content } = matter(md);

  // Split on `## ` at start-of-line.  We then re-merge any block that does
  // NOT have a `<!-- node:` meta comment into the previous real-node body
  // (or the header region).
  const rawBlocks = content.split(/^## /m);
  const header = rawBlocks[0];
  const overviewMatch = header.match(/^> (.*)$/m);
  const overview = overviewMatch ? overviewMatch[1].trim() : '';

  // Re-assemble blocks: only start a new node when the block has a meta comment.
  // Blocks without meta are treated as continuation content of the preceding node
  // (or dropped into the header if no node has been started yet).
  const nodeEntries: Array<{ title: string; body: string }> = [];

  for (let i = 1; i < rawBlocks.length; i++) {
    const block = rawBlocks[i];
    const nlIdx = block.indexOf('\n');
    const title = nlIdx === -1 ? block.trim() : block.slice(0, nlIdx).trim();
    const body = nlIdx === -1 ? '' : block.slice(nlIdx + 1);

    // Check whether the first non-empty line after the title is a meta comment
    const firstNonEmpty = body.split('\n').find(l => l.trim() !== '') ?? '';
    if (firstNonEmpty.includes('<!-- node:')) {
      // Real node — start a new entry
      nodeEntries.push({ title, body });
    } else {
      // Stray `## heading` — fold back into the last real node's body,
      // or into the header region if no node started yet.
      if (nodeEntries.length > 0) {
        const prev = nodeEntries[nodeEntries.length - 1];
        prev.body += `\n## ${block}`;
      }
      // If no nodes yet, we ignore it (it becomes part of the header region)
    }
  }

  const nodes: TaskNode[] = nodeEntries
    .map(({ title, body }) => parseNode(title, body))
    .sort((a, b) => a.order - b.order);

  return {
    id: String(data.id ?? ''),
    title: String(data.title ?? ''),
    status: (data.status as ProjectStatus) ?? 'active',
    priority: (data.priority as Priority) ?? 'normal',
    created: toDateStr(data.created),
    updated: toDateStr(data.updated),
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    overview,
    nodes,
  };
}
