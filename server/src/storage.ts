import { readFile, writeFile, mkdir, readdir, stat } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import type { Project, ProjectSummary } from '@notepod/shared';
import { parseProject } from './markdown/parse.js';
import { serializeProject } from './markdown/serialize.js';

export function createStorage(root: string) {
  const rootResolved = resolve(root);
  // Guard against path traversal: a project id must resolve to a direct child of root.
  // (ids may legitimately contain CJK chars, which this allows; it only blocks `..` / separators.)
  const dirOf = (id: string) => {
    const dir = resolve(rootResolved, id);
    if (dir !== rootResolved && !dir.startsWith(rootResolved + sep)) {
      throw new Error(`invalid project id: ${id}`);
    }
    return dir;
  };
  const fileOf = (id: string) => join(dirOf(id), 'project.md');

  async function writeProject(p: Project): Promise<void> {
    await mkdir(dirOf(p.id), { recursive: true });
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
      } catch (err) {
        console.warn(`[notepod] skipping ${e.name}:`, err instanceof Error ? err.message : err);
      }
    }
    return out;
  }

  async function mtimeOf(id: string): Promise<number> {
    try { return (await stat(fileOf(id))).mtimeMs; } catch { return 0; }
  }

  return { root, writeProject, readProject, listProjects, mtimeOf };
}

export type Storage = ReturnType<typeof createStorage>;
