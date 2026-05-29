import { create } from 'zustand';
import type { Project, TaskNode, ProjectSummary } from '@notepod/shared';
import { api } from './api.js';

// ---- pure reducers (unit-tested) ----
export function reorderNodes(p: Project, from: number, to: number): Project {
  const nodes = [...p.nodes];
  const [m] = nodes.splice(from, 1);
  nodes.splice(to, 0, m);
  return { ...p, nodes: nodes.map((n, i) => ({ ...n, order: i + 1 })) };
}
export function applyNodePatch(p: Project, nodeId: string, patch: Partial<TaskNode>): Project {
  return { ...p, nodes: p.nodes.map(n => (n.id === nodeId ? { ...n, ...patch } : n)) };
}
export function toggleTodo(p: Project, nodeId: string, idx: number): Project {
  return applyNodePatch(p, nodeId, {
    todos: p.nodes.find(n => n.id === nodeId)!.todos.map((t, i) => (i === idx ? { ...t, done: !t.done } : t)),
  });
}

// ---- zustand store ----
interface State {
  summaries: ProjectSummary[];
  current: Project | null;
  currentMtime: number | null;
  selectedNodeId: string | null;
  loadList: () => Promise<void>;
  openProject: (id: string) => Promise<void>;
  createProject: (title: string) => Promise<void>;
  selectNode: (id: string) => void;
  addNode: () => void;
  mutate: (fn: (p: Project) => Project) => void;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

export const useStore = create<State>((set, get) => ({
  summaries: [],
  current: null,
  currentMtime: null,
  selectedNodeId: null,
  loadList: async () => set({ summaries: await api.list() }),
  openProject: async (id) => {
    const { project, mtime } = await api.get(id);
    set({ current: project, currentMtime: mtime, selectedNodeId: project.nodes[0]?.id ?? null });
  },
  createProject: async (title) => {
    const { project, mtime } = await api.create(title);
    await get().loadList();
    set({ current: project, currentMtime: mtime, selectedNodeId: null });
  },
  selectNode: (id) => set({ selectedNodeId: id }),
  addNode: () => {
    const cur = get().current;
    if (!cur) return;
    const id = `node-${crypto.randomUUID().slice(0, 8)}`;
    const order = cur.nodes.length ? Math.max(...cur.nodes.map((n) => n.order)) + 1 : 1;
    const node: TaskNode = {
      id, title: '新任务', status: 'todo', priority: 'normal', order,
      group: '', ddl: '', brief: { what: '', approach: '', goal: '' },
      todos: [], progress: '', results: '',
    };
    get().mutate((p) => ({ ...p, nodes: [...p.nodes, node] }));
    set({ selectedNodeId: id });
  },
  mutate: (fn) => {
    const cur = get().current;
    if (!cur) return;
    const next = fn(cur);
    set({ current: next });
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      const base = get().currentMtime ?? 0;
      let res: Awaited<ReturnType<typeof api.update>>;
      try { res = await api.update(next, base); }
      catch { return; } // network error: keep local state, drop this save (MVP)
      if (res.conflict) {
        const reload = window.confirm('该项目的文件已被外部修改。重新加载磁盘版本？（你最近未保存的本地更改将丢失）');
        if (reload) await get().openProject(next.id);
        return;
      }
      set({ currentMtime: res.mtime }); // CRITICAL: refresh mtime so the next save matches
      get().loadList();
    }, 500);
  },
}));
