import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useStore } from '../store.js';
import NodeHeader from './NodeHeader.js';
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
      title: '设计数据模型',
      status: 'doing',
      priority: 'urgent',
      order: 1,
      group: '',
      ddl: '2026-06-10',
      brief: { what: '', approach: '', goal: '' },
      todos: [],
      progress: '',
      results: '',
    },
  ],
};

beforeEach(() => {
  vi.useFakeTimers();
  useStore.setState({ summaries: [], current: project, selectedNodeId: 'n1' });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('NodeHeader', () => {
  it('renders selected node title and breadcrumb with project title', () => {
    render(<NodeHeader />);
    // The title input should have the node's title as its value
    const titleInput = screen.getByDisplayValue('设计数据模型');
    expect(titleInput).toBeInTheDocument();
    // Breadcrumb shows project title
    expect(screen.getByText('AI 写作助手 / Node')).toBeInTheDocument();
  });

  it('renders hint when no node is selected', () => {
    useStore.setState({ summaries: [], current: project, selectedNodeId: null });
    render(<NodeHeader />);
    expect(screen.getByText('← 选择一个 Node 查看详情')).toBeInTheDocument();
  });

  it('changing priority select updates node priority in the store', () => {
    render(<NodeHeader />);
    // Find the priority select by its current value
    const prioritySelect = screen.getByDisplayValue('紧急');
    fireEvent.change(prioritySelect, { target: { value: 'high' } });
    const updated = useStore.getState().current?.nodes.find((n) => n.id === 'n1');
    expect(updated?.priority).toBe('high');
  });

  it('changing status select updates node status in the store', () => {
    render(<NodeHeader />);
    // Find the status select by its current value (contains icon + label)
    const statusSelect = screen.getByDisplayValue((v) => v.includes('进行中'));
    fireEvent.change(statusSelect, { target: { value: 'done' } });
    const updated = useStore.getState().current?.nodes.find((n) => n.id === 'n1');
    expect(updated?.status).toBe('done');
  });

  it('editing group input strips whitespace before storing', () => {
    render(<NodeHeader />);
    // Find the group input by placeholder
    const groupInput = screen.getByPlaceholderText('—');
    fireEvent.change(groupInput, { target: { value: 'team alpha' } });
    const updated = useStore.getState().current?.nodes.find((n) => n.id === 'n1');
    expect(updated?.group).toBe('teamalpha');
  });
});
