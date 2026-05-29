import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useStore } from '../store.js';
import TopBar from './TopBar.js';
import type { Project } from '@notepod/shared';
import { api } from '../api.js';

vi.mock('../api.js', () => ({
  api: {
    info: vi.fn().mockResolvedValue({ root: '/Users/test/notepod' }),
    raw: vi.fn().mockResolvedValue({
      path: '/Users/test/notepod/p1/project.md',
      content: '---\nid: p1\n---\n\n# 我的项目\n> 项目说明',
    }),
  },
}));

const project: Project = {
  id: 'p1', title: '我的项目', status: 'active', priority: 'normal',
  created: '2026-05-29', updated: '2026-05-29', tags: [], overview: '', nodes: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.info).mockResolvedValue({ root: '/Users/test/notepod' });
  vi.mocked(api.raw).mockResolvedValue({
    path: '/Users/test/notepod/p1/project.md',
    content: '---\nid: p1\n---\n\n# 我的项目\n> 项目说明',
  });
});

describe('TopBar storage-path viewer', () => {
  it('renders the storage root in the pill', async () => {
    useStore.setState({ summaries: [], current: project, currentMtime: 0, selectedNodeId: null });
    render(<TopBar />);
    await waitFor(() => expect(screen.getByText(/存储路径/)).toBeInTheDocument());
  });

  it('clicking the pill opens a modal with the project.md path and raw content', async () => {
    useStore.setState({ summaries: [], current: project, currentMtime: 0, selectedNodeId: null });
    render(<TopBar />);
    fireEvent.click(screen.getByText(/存储路径/));
    expect(api.raw).toHaveBeenCalledWith('p1');
    expect(await screen.findByText('/Users/test/notepod/p1/project.md')).toBeInTheDocument();
    expect(await screen.findByText(/# 我的项目/)).toBeInTheDocument();
  });

  it('falls back to showing the storage root when no project is open', async () => {
    useStore.setState({ summaries: [], current: null, currentMtime: 0, selectedNodeId: null });
    render(<TopBar />);
    await waitFor(() => expect(screen.getByText(/存储路径/)).toBeInTheDocument());
    fireEvent.click(screen.getByText(/存储路径/));
    expect(api.raw).not.toHaveBeenCalled();
    expect(await screen.findByText(/未打开任何项目/)).toBeInTheDocument();
  });
});
