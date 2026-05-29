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
  // Project display order lives in a single root-level metadata file rather than
  // inside each project.md, so reordering never touches the .md files (no mtime
  // churn / conflict prompts, and the LLM-facing project.md stays content-only).
  const orderFile = join(rootResolved, '.notepod-order.json');

  async function readOrder(): Promise<string[]> {
    try {
      const parsed = JSON.parse(await readFile(orderFile, 'utf8'));
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch { return []; }
  }

  async function writeOrder(ids: string[]): Promise<void> {
    await mkdir(rootResolved, { recursive: true });
    await writeFile(orderFile, JSON.stringify(ids, null, 2), 'utf8');
  }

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
    // Sort by the persisted display order; unknown / newly-created projects keep
    // their natural readdir position and fall after the explicitly-ordered ones.
    const order = await readOrder();
    const rank = (id: string) => {
      const i = order.indexOf(id);
      return i === -1 ? Number.MAX_SAFE_INTEGER : i;
    };
    out.sort((a, b) => rank(a.id) - rank(b.id)); // Array.sort is stable → ties keep readdir order
    return out;
  }

  async function mtimeOf(id: string): Promise<number> {
    try { return (await stat(fileOf(id))).mtimeMs; } catch { return 0; }
  }

  // Raw, unparsed project.md plus its absolute path — for "view the file on disk".
  // fileOf already enforces the path-traversal guard via dirOf.
  async function rawProject(id: string): Promise<{ path: string; content: string }> {
    const path = fileOf(id);
    return { path, content: await readFile(path, 'utf8') };
  }

  return { root, writeProject, readProject, listProjects, mtimeOf, readOrder, writeOrder, rawProject };
}

export type Storage = ReturnType<typeof createStorage>;
