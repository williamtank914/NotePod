import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStorage } from './storage.js';
import { sampleProject } from './markdown/fixtures.js';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'notepod-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe('storage', () => {
  it('writes a project to <root>/<id>/project.md and reads it back', async () => {
    const s = createStorage(dir);
    await s.writeProject(sampleProject);
    const got = await s.readProject(sampleProject.id);
    expect(got.title).toBe('AI 写作助手');
    expect(got.nodes).toHaveLength(2);
  });

  it('lists project summaries with done counts', async () => {
    const s = createStorage(dir);
    await s.writeProject(sampleProject);
    const list = await s.listProjects();
    expect(list).toEqual([
      { id: sampleProject.id, title: 'AI 写作助手', status: 'active', nodeCount: 2, doneCount: 1 },
    ]);
  });

  it('rejects path-traversal ids (cannot escape root)', async () => {
    const s = createStorage(dir);
    await expect(s.readProject('../../etc/passwd')).rejects.toThrow(/invalid project id/);
    await expect(
      s.writeProject({ ...sampleProject, id: '../escaped' }),
    ).rejects.toThrow(/invalid project id/);
  });
});
