import { readFile, writeFile, mkdir, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { Project, ProjectSummary } from '@notepod/shared';
import { parseProject } from './markdown/parse.js';
import { serializeProject } from './markdown/serialize.js';

export function createStorage(root: string) {
  const fileOf = (id: string) => join(root, id, 'project.md');

  async function writeProject(p: Project): Promise<void> {
    await mkdir(join(root, p.id), { recursive: true });
    await writeFile(fileOf(p.id), serializeProject(p), 'utf8');
  }

  async function readProject(id: string): Promise<Project> {
    return parseProject(await readFile(fileOf(id), 'utf8'));
  }

  async function listProjects(): Promise<ProjectSummary[]> {
    await mkdir(root, { recursive: true });
    const entries = await readdir(root, { withFileTypes: true });
    const out: ProjectSummary[] = [];
    for (const e of entries) {
      if (!e.isDirectory()) continue;
      try {
        const p = await readProject(e.name);
        out.push({
          id: p.id, title: p.title, status: p.status,
          nodeCount: p.nodes.length,
          doneCount: p.nodes.filter(n => n.status === 'done').length,
        });
      } catch { /* 跳过非法目录 */ }
    }
    return out;
  }

  async function mtimeOf(id: string): Promise<number> {
    try { return (await stat(fileOf(id))).mtimeMs; } catch { return 0; }
  }

  return { root, writeProject, readProject, listProjects, mtimeOf };
}

export type Storage = ReturnType<typeof createStorage>;
