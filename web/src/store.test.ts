import { describe, it, expect } from 'vitest';
import { reorderNodes, applyNodePatch, toggleTodo } from './store.js';
import type { Project } from '@notepod/shared';

const base: Project = {
  id: 'p1', title: 'P', status: 'active', priority: 'normal',
  created: '2026-05-29', updated: '2026-05-29', tags: [], overview: '',
  nodes: [
    { id: 'a', title: 'A', status: 'todo', priority: 'normal', order: 1, group: '', ddl: '', brief: { what: '', approach: '', goal: '' }, todos: [{ text: 't', done: false }], progress: '', results: '' },
    { id: 'b', title: 'B', status: 'todo', priority: 'low', order: 2, group: '', ddl: '', brief: { what: '', approach: '', goal: '' }, todos: [], progress: '', results: '' },
  ],
};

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
