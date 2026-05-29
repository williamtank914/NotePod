import { describe, it, expect } from 'vitest';
import { parseProject } from './parse.js';
import { serializeProject } from './serialize.js';
import type { Project } from '@notepod/shared';

/** Minimal valid project factory so tests don't repeat boilerplate */
function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: 'proj-test',
    title: 'Test Project',
    status: 'active',
    priority: 'normal',
    created: '2026-01-01',
    updated: '2026-01-01',
    tags: [],
    overview: 'overview text',
    nodes: [
      {
        id: 'node-test1',
        title: '测试节点',
        status: 'todo',
        priority: 'normal',
        order: 1,
        group: '',
        ddl: '',
        brief: { what: '做点事', approach: '方案', goal: '目标' },
        todos: [],
        progress: '',
        results: '',
      },
    ],
    ...overrides,
  };
}

describe('parse.hardening — edge-case round-trips', () => {
  // Test 1: Empty overview round-trips
  it('empty overview round-trips (parse(serialize(p)) deep-equals p)', () => {
    const p = makeProject({ overview: '' });
    expect(parseProject(serializeProject(p))).toEqual(p);
  });

  it('empty overview: serialize(parse(md)) === md (idempotency)', () => {
    const p = makeProject({ overview: '' });
    const md = serializeProject(p);
    expect(serializeProject(parseProject(md))).toBe(md);
  });

  // Test 2: All-empty node sections round-trip
  it('all-empty node sections round-trip (brief/progress/results empty, todos [])', () => {
    const p = makeProject({
      nodes: [
        {
          id: 'node-empty',
          title: '空节点',
          status: 'todo',
          priority: 'normal',
          order: 1,
          group: '',
          ddl: '',
          brief: { what: '', approach: '', goal: '' },
          todos: [],
          progress: '',
          results: '',
        },
      ],
    });
    const parsed = parseProject(serializeProject(p));
    const node = parsed.nodes[0];
    expect(node.brief.what).toBe('');
    expect(node.brief.approach).toBe('');
    expect(node.brief.goal).toBe('');
    expect(node.todos).toEqual([]);
    expect(node.progress).toBe('');
    expect(node.results).toBe('');
  });

  // Test 3: Stray ### heading inside 进展记录 stays in progress (no data loss)
  it('stray ### heading inside 进展记录 is NOT split off — both substrings present', () => {
    const p = makeProject({
      nodes: [
        {
          id: 'node-stray-h3',
          title: '有内嵌标题的节点',
          status: 'todo',
          priority: 'normal',
          order: 1,
          group: '',
          ddl: '',
          brief: { what: '', approach: '', goal: '' },
          todos: [],
          progress: '前面\n\n### 我的小标题\n后面',
          results: '',
        },
      ],
    });
    const md = serializeProject(p);
    // Must not throw
    const parsed = parseProject(md);
    const progress = parsed.nodes[0].progress;
    // No data loss: both parts present
    expect(progress).toContain('我的小标题');
    expect(progress).toContain('后面');
  });

  // Test 4: Stray ## heading inside a section does NOT crash and does NOT create phantom node
  it('stray ## heading inside 进展记录 does NOT crash and does NOT create a phantom node', () => {
    const p = makeProject({
      nodes: [
        {
          id: 'node-stray-h2',
          title: '有二级标题的节点',
          status: 'todo',
          priority: 'normal',
          order: 1,
          group: '',
          ddl: '',
          brief: { what: '', approach: '', goal: '' },
          todos: [],
          progress: '## 不是节点\n正文',
          results: '',
        },
      ],
    });
    const md = serializeProject(p);
    // Must not throw
    let parsed: Project;
    expect(() => { parsed = parseProject(md); }).not.toThrow();
    parsed = parseProject(md);
    // The stray ## must NOT become a new node
    expect(parsed.nodes.length).toBe(1);
    // The text is preserved in progress
    expect(parsed.nodes[0].progress).toContain('不是节点');
    expect(parsed.nodes[0].progress).toContain('正文');
  });

  // Test 5: Multiline overview collapses to one line and re-serialize is idempotent
  it('multiline overview collapses to single line after round-trip', () => {
    const p = makeProject({ overview: 'line1\nline2' });
    const parsed = parseProject(serializeProject(p));
    expect(parsed.overview).toBe('line1 line2');
  });

  it('multiline overview: re-serialize is idempotent after first parse', () => {
    const p = makeProject({ overview: 'line1\nline2' });
    const md = serializeProject(p);
    const md2 = serializeProject(parseProject(md));
    expect(md2).toBe(md);
  });

  // Test 6: Hand-edited unquoted date is coerced to YYYY-MM-DD string (not a locale Date string)
  it('unquoted date in frontmatter is coerced to YYYY-MM-DD string', () => {
    // gray-matter parses `created: 2026-05-29` (no quotes) as a JS Date
    const rawMd = `---
id: proj-hand
title: Hand Edited
status: active
priority: normal
created: 2026-05-29
updated: 2026-01-15
tags: []
---

# Hand Edited

`;
    const parsed = parseProject(rawMd);
    expect(parsed.created).toBe('2026-05-29');
    expect(parsed.updated).toBe('2026-01-15');
  });

  // Test 7: Node title with injected newline round-trips without phantom nodes
  it('node title with embedded newline does not create a phantom node and collapses to space', () => {
    const p = makeProject({
      nodes: [
        {
          id: 'node-newline-title',
          title: 'a\nb',
          status: 'todo',
          priority: 'normal',
          order: 1,
          group: '',
          ddl: '',
          brief: { what: '', approach: '', goal: '' },
          todos: [],
          progress: '',
          results: '',
        },
      ],
    });
    const md = serializeProject(p);
    const parsed = parseProject(md);
    // Must still have exactly one node (no phantom created by the injected newline)
    expect(parsed.nodes.length).toBe(1);
    // Title collapses the newline to a space
    expect(parsed.nodes[0].title).toBe('a b');
  });

  // Test 8: Node group with spaces is stripped and round-trips correctly
  it('node group with spaces serializes to group without spaces and round-trips', () => {
    const p = makeProject({
      nodes: [
        {
          id: 'node-group-spaces',
          title: '分组节点',
          status: 'todo',
          priority: 'normal',
          order: 1,
          group: 'x y',
          ddl: '',
          brief: { what: '', approach: '', goal: '' },
          todos: [],
          progress: '',
          results: '',
        },
      ],
    });
    const md = serializeProject(p);
    // The serialized meta comment must not contain spaces inside the group value
    expect(md).toContain('group=xy');
    // After round-trip, group is 'xy' (spaces stripped)
    const parsed = parseProject(md);
    expect(parsed.nodes[0].group).toBe('xy');
  });
});
