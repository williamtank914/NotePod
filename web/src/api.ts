import type { Project, ProjectSummary } from '@notepod/shared';

const enc = encodeURIComponent;

export const api = {
  list: () => fetch('/api/pods').then(r => r.json() as Promise<ProjectSummary[]>),
  get: (id: string) => fetch(`/api/pods/${enc(id)}`).then(r => r.json() as Promise<Project>),
  create: (title: string) =>
    fetch('/api/pods', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title }) })
      .then(r => r.json() as Promise<Project>),
  update: (p: Project) =>
    fetch(`/api/pods/${enc(p.id)}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(p) }),
};
