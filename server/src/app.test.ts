import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildApp } from './app.js';
import { createStorage } from './storage.js';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'notepod-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe('API', () => {
  it('POST /api/pods creates a project, GET /api/pods lists it', async () => {
    const app = buildApp(createStorage(dir));
    const create = await app.inject({ method: 'POST', url: '/api/pods', payload: { title: '新项目' } });
    expect(create.statusCode).toBe(201);
    const created = create.json();
    expect(created.title).toBe('新项目');
    expect(created.id).toMatch(/^project-/);

    const list = await app.inject({ method: 'GET', url: '/api/pods' });
    expect(list.json()).toHaveLength(1);
  });

  it('PUT /api/pods/:id persists changes', async () => {
    const app = buildApp(createStorage(dir));
    const created = (await app.inject({ method: 'POST', url: '/api/pods', payload: { title: 'P' } })).json();
    created.title = '改名了';
    const put = await app.inject({ method: 'PUT', url: `/api/pods/${created.id}`, payload: created });
    expect(put.statusCode).toBe(200);
    const got = (await app.inject({ method: 'GET', url: `/api/pods/${created.id}` })).json();
    expect(got.title).toBe('改名了');
  });
});
