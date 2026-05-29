import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useStore } from '../store.js';
import DetailLeft from './DetailLeft.js';
import type { Project } from '@notepod/shared';

// Mock MarkdownEditor to a simple textarea so we can test ToDo logic
// without dealing with Tiptap mounting complexity in detail-heavy tests.
// The real MarkdownEditor is verified by MarkdownEditor.test.tsx + the build.
vi.mock('./MarkdownEditor.js', () => ({
  default: ({ content, onChange, className }: { content: string; onChange: (v: string) => void; className?: string }) => (
    <textarea
      data-testid="md-editor"
      className={className}
      defaultValue={content}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}));

vi.mock('../api.js', () => ({
  api: { list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn() },
}));

const project: Project = {
  id: 'p1',
  title: 'Test Project',
  status: 'active',
  priority: 'normal',
  created: '2026-05-29',
  updated: '2026-05-29',
  tags: [],
  overview: '',
  nodes: [
    {
      id: 'n1',
      title: '测试节点',
      status: 'todo',
      priority: 'normal',
      order: 1,
      group: '',
      ddl: '',
      brief: { what: '测试内容', approach: '', goal: '' },
      todos: [{ text: '写测试', done: false }],
      progress: '',
      results: '',
    },
  ],
};

beforeEach(() => {
  useStore.setState({
    summaries: [],
    current: project,
    selectedNodeId: 'n1',
  });
});

describe('DetailLeft', () => {
  it('renders the todo item text', () => {
    render(<DetailLeft />);
    expect(screen.getByDisplayValue('写测试')).toBeInTheDocument();
  });

  it('clicking the checkbox toggles todo done state', () => {
    render(<DetailLeft />);
    const checkbox = screen.getByRole('checkbox');
    expect(checkbox).not.toBeChecked();
    fireEvent.click(checkbox);
    expect(useStore.getState().current!.nodes[0].todos[0].done).toBe(true);
  });

  it('clicking ＋添加待办 adds a new todo', () => {
    render(<DetailLeft />);
    const addBtn = screen.getByText('＋ 添加待办');
    fireEvent.click(addBtn);
    expect(useStore.getState().current!.nodes[0].todos).toHaveLength(2);
  });

  it('shows placeholder when no node selected', () => {
    useStore.setState({ selectedNodeId: null });
    render(<DetailLeft />);
    expect(screen.getByText('← 选择一个 Node')).toBeInTheDocument();
  });
});
