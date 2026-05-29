import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useStore } from '../store.js';
import Nav from './Nav.js';
import type { Project } from '@notepod/shared';

vi.mock('../api.js', () => ({
  api: { list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn() },
}));

const project: Project = {
  id: 'p1',
  title: 'AI 写作助手',
  status: 'active',
  priority: 'high',
  created: '2026-05-29',
  updated: '2026-05-29',
  tags: [],
  overview: '',
  nodes: [
    {
      id: 'n1',
      title: '调研竞品',
      status: 'done',
      priority: 'high',
      order: 1,
      group: '',
      ddl: '',
      brief: { what: '摸清竞品能力', approach: '', goal: '' },
      todos: [
        { text: 'a', done: true },
        { text: 'b', done: false },
      ],
      progress: '',
      results: '',
    },
    {
      id: 'n2',
      title: '设计数据模型',
      status: 'doing',
      priority: 'urgent',
      order: 2,
      group: '',
      ddl: '2026-06-10',
      brief: { what: '确定数据结构', approach: '', goal: '' },
      todos: [],
      progress: '',
      results: '',
    },
  ],
};

beforeEach(() => {
  useStore.setState({
    summaries: [
      { id: 'p1', title: 'AI 写作助手', status: 'active', nodeCount: 2, doneCount: 1 },
    ],
    current: project,
    selectedNodeId: 'n2',
  });
});

describe('Nav', () => {
  it('renders project with done/total count', () => {
    render(<Nav />);
    expect(screen.getByText('AI 写作助手')).toBeInTheDocument();
    expect(screen.getByText('1/2')).toBeInTheDocument();
  });

  it('renders the node chain for the current project with what-summaries', () => {
    render(<Nav />);
    expect(screen.getByText('调研竞品')).toBeInTheDocument();
    expect(screen.getByText('摸清竞品能力')).toBeInTheDocument();
    expect(screen.getByText('设计数据模型')).toBeInTheDocument();
  });

  it('clicking a node selects it', () => {
    render(<Nav />);
    fireEvent.click(screen.getByText('调研竞品'));
    expect(useStore.getState().selectedNodeId).toBe('n1');
  });
});
