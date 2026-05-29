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
