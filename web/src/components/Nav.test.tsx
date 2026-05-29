import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useStore } from '../store.js';
import Nav from './Nav.js';
import type { Project } from '@notepod/shared';

import { api } from '../api.js';

vi.mock('../api.js', () => ({
  api: {
    list: vi.fn().mockResolvedValue([]),
    get: vi.fn(),
    create: vi.fn().mockResolvedValue({
      project: { id: 'p2', title: '我的项目', status: 'active', priority: 'normal', created: '2026-05-29', updated: '2026-05-29', tags: [], overview: '', nodes: [] },
      mtime: 0,
    }),
    update: vi.fn().mockResolvedValue({ conflict: false, project: null, mtime: 0 }),
  },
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

  it('clicking ＋ 新建 Node appends a node and selects it', () => {
    render(<Nav />);
    const before = useStore.getState().current!.nodes.length;
    fireEvent.click(screen.getByText('＋ 新建 Node'));
    const st = useStore.getState();
    expect(st.current!.nodes).toHaveLength(before + 1);
    const added = st.current!.nodes[before];
    expect(st.selectedNodeId).toBe(added.id);
  });

  it('clicking ＋ 新建 Project calls api.create with the prompt value', async () => {
    vi.spyOn(window, 'prompt').mockReturnValue('我的项目');
    render(<Nav />);
    fireEvent.click(screen.getByText('＋ 新建 Project'));
    await waitFor(() => expect(api.create).toHaveBeenCalledWith('我的项目'));
  });
});
