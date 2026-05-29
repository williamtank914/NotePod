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
