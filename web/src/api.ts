import type { Project, ProjectSummary } from '@notepod/shared';

const enc = encodeURIComponent;
const MTIME = 'X-Notepod-Mtime';

export const api = {
  info: () => fetch('/api/info').then(r => r.json() as Promise<{ root: string }>),
  raw: (id: string) =>
    fetch(`/api/pods/${enc(id)}/raw`).then(r => r.json() as Promise<{ path: string; content: string }>),
  list: () => fetch('/api/pods').then(r => r.json() as Promise<ProjectSummary[]>),
  get: async (id: string) => {
    const r = await fetch(`/api/pods/${enc(id)}`);
    const project = (await r.json()) as Project;
    return { project, mtime: Number(r.headers.get(MTIME) ?? 0) };
  },
  create: async (title: string) => {
    const r = await fetch('/api/pods', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title }) });
    const project = (await r.json()) as Project;
    return { project, mtime: Number(r.headers.get(MTIME) ?? 0) };
  },
  update: async (p: Project, baseMtime: number): Promise<{ conflict: true } | { conflict: false; project: Project; mtime: number }> => {
    const r = await fetch(`/api/pods/${enc(p.id)}`, { method: 'PUT', headers: { 'content-type': 'application/json', [MTIME]: String(baseMtime) }, body: JSON.stringify(p) });
    if (r.status === 409) return { conflict: true };
    const project = (await r.json()) as Project;
    return { conflict: false, project, mtime: Number(r.headers.get(MTIME) ?? 0) };
  },
  reorderProjects: (order: string[]) =>
    fetch('/api/pods-order', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ order }),
    }).then(() => undefined),
};
