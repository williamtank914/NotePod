import { describe, it, expect, vi, beforeEach } from 'vitest';
import { reorderNodes, applyNodePatch, toggleTodo, useStore } from './store.js';
import type { Project } from '@notepod/shared';
import { api } from './api.js';

vi.mock('./api.js', () => ({
  api: {
    list: vi.fn().mockResolvedValue([]),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn().mockResolvedValue({ conflict: false, project: null, mtime: 0 }),
  },
}));

const base: Project = {
  id: 'p1', title: 'P', status: 'active', priority: 'normal',
  created: '2026-05-29', updated: '2026-05-29', tags: [], overview: '',
  nodes: [
    { id: 'a', title: 'A', status: 'todo', priority: 'normal', order: 1, group: '', ddl: '', brief: { what: '', approach: '', goal: '' }, todos: [{ text: 't', done: false }], progress: '', results: '' },
    { id: 'b', title: 'B', status: 'todo', priority: 'low', order: 2, group: '', ddl: '', brief: { what: '', approach: '', goal: '' }, todos: [], progress: '', results: '' },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  // Reset default for update mock after clearAllMocks
  vi.mocked(api.update).mockResolvedValue({ conflict: false, project: base, mtime: 0 });
});

describe('store reducers', () => {
  it('reorderNodes moves a node and renumbers order', () => {
    const p = reorderNodes(base, 0, 1);
    expect(p.nodes.map(n => n.id)).toEqual(['b', 'a']);
    expect(p.nodes.map(n => n.order)).toEqual([1, 2]);
  });

  it('applyNodePatch updates a single node immutably', () => {
    const p = applyNodePatch(base, 'a', { priority: 'urgent' });
    expect(p.nodes.find(n => n.id === 'a')!.priority).toBe('urgent');
    expect(base.nodes[0].priority).toBe('normal'); // original unchanged
  });

  it('toggleTodo flips a todo done flag', () => {
    const p = toggleTodo(base, 'a', 0);
    expect(p.nodes.find(n => n.id === 'a')!.todos[0].done).toBe(true);
  });
});

describe('store addNode action', () => {
  it('addNode appends a default node and selects it', () => {
    const storeBase: Project = {
      id: 'p1', title: 'P', status: 'active', priority: 'normal',
      created: '2026-05-29', updated: '2026-05-29', tags: [], overview: '',
      nodes: [{
        id: 'a', title: 'A', status: 'todo', priority: 'normal', order: 1,
        group: '', ddl: '', brief: { what: '', approach: '', goal: '' },
        todos: [], progress: '', results: '',
      }],
    };
    useStore.setState({ current: storeBase, selectedNodeId: 'a', summaries: [] });
    useStore.getState().addNode();
    const st = useStore.getState();
    expect(st.current!.nodes).toHaveLength(2);
    const added = st.current!.nodes[1];
    expect(added.status).toBe('todo');
    expect(added.priority).toBe('normal');
    expect(added.order).toBe(2);
    expect(added.title).toBeTruthy();
    expect(st.selectedNodeId).toBe(added.id);
  });
});

describe('store openProject', () => {
  it('openProject stores currentMtime from api.get', async () => {
    const proj: Project = {
      id: 'p1', title: 'P', status: 'active', priority: 'normal',
      created: '2026-05-29', updated: '2026-05-29', tags: [], overview: '',
      nodes: [],
    };
    vi.mocked(api.get).mockResolvedValue({ project: proj, mtime: 123 });
    await useStore.getState().openProject('p1');
    expect(useStore.getState().currentMtime).toBe(123);
    expect(useStore.getState().current).toEqual(proj);
  });
});
