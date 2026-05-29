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
