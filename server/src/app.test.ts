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
  it('GET /api/info returns { root: <temp dir> }', async () => {
    const app = buildApp(createStorage(dir));
    const res = await app.inject({ method: 'GET', url: '/api/info' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ root: dir });
  });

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

  it('GET /api/pods/:id returns X-Notepod-Mtime header with numeric value > 0', async () => {
    const app = buildApp(createStorage(dir));
    const created = (await app.inject({ method: 'POST', url: '/api/pods', payload: { title: '测试' } })).json();
    const get = await app.inject({ method: 'GET', url: `/api/pods/${created.id}` });
    expect(get.statusCode).toBe(200);
    const mtime = Number(get.headers['x-notepod-mtime']);
    expect(mtime).toBeGreaterThan(0);
  });

  it('POST /api/pods returns X-Notepod-Mtime header with numeric value > 0', async () => {
    const app = buildApp(createStorage(dir));
    const create = await app.inject({ method: 'POST', url: '/api/pods', payload: { title: '新项目' } });
    expect(create.statusCode).toBe(201);
    const mtime = Number(create.headers['x-notepod-mtime']);
    expect(mtime).toBeGreaterThan(0);
  });

  it('PUT with a stale X-Notepod-Mtime returns 409', async () => {
    const app = buildApp(createStorage(dir));
    const created = (await app.inject({ method: 'POST', url: '/api/pods', payload: { title: 'P' } })).json();
    const put = await app.inject({
      method: 'PUT',
      url: `/api/pods/${created.id}`,
      payload: created,
      headers: { 'x-notepod-mtime': '99999999' }, // ~1970, guaranteed different from real mtime
    });
    expect(put.statusCode).toBe(409);
    const body = put.json();
    expect(body.error).toBe('conflict');
    expect(typeof body.mtime).toBe('number');
  });

  it('PUT with no mtime header still succeeds (base=0 skips check)', async () => {
    const app = buildApp(createStorage(dir));
    const created = (await app.inject({ method: 'POST', url: '/api/pods', payload: { title: 'P' } })).json();
    created.title = '改名了';
    const put = await app.inject({ method: 'PUT', url: `/api/pods/${created.id}`, payload: created });
    expect(put.statusCode).toBe(200);
  });

  it('PUT with the matching mtime succeeds and returns a new X-Notepod-Mtime', async () => {
    const app = buildApp(createStorage(dir));
    const postRes = await app.inject({ method: 'POST', url: '/api/pods', payload: { title: 'P' } });
    const created = postRes.json();
    const baseMtime = postRes.headers['x-notepod-mtime'] as string;
    expect(Number(baseMtime)).toBeGreaterThan(0);

    created.title = '改名了';
    const put = await app.inject({
      method: 'PUT',
      url: `/api/pods/${created.id}`,
      payload: created,
      headers: { 'x-notepod-mtime': baseMtime },
    });
    expect(put.statusCode).toBe(200);
    const newMtime = Number(put.headers['x-notepod-mtime']);
    expect(newMtime).toBeGreaterThan(0);
  });

  it('PUT /api/pods-order persists project display order', async () => {
    const app = buildApp(createStorage(dir));
    const a = (await app.inject({ method: 'POST', url: '/api/pods', payload: { title: 'A' } })).json();
    const b = (await app.inject({ method: 'POST', url: '/api/pods', payload: { title: 'B' } })).json();

    const reorder = await app.inject({
      method: 'PUT', url: '/api/pods-order', payload: { order: [b.id, a.id] },
    });
    expect(reorder.statusCode).toBe(200);

    const list = (await app.inject({ method: 'GET', url: '/api/pods' })).json();
    expect(list.map((p: { id: string }) => p.id)).toEqual([b.id, a.id]);
  });

  it('PUT /api/pods-order rejects a non-array body', async () => {
    const app = buildApp(createStorage(dir));
    const res = await app.inject({ method: 'PUT', url: '/api/pods-order', payload: { order: 'nope' } });
    expect(res.statusCode).toBe(400);
  });

  it('GET /api/pods/:id/raw returns the absolute path and raw project.md text', async () => {
    const app = buildApp(createStorage(dir));
    const created = (await app.inject({ method: 'POST', url: '/api/pods', payload: { title: '原文测试' } })).json();
    const res = await app.inject({ method: 'GET', url: `/api/pods/${created.id}/raw` });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.path).toContain(`${created.id}/project.md`);
    expect(body.content).toContain('# 原文测试');     // frontmatter + body present
    expect(body.content).toContain('id: ' + created.id);
  });

  it('GET /api/pods/:id/raw returns 404 for an unknown id', async () => {
    const app = buildApp(createStorage(dir));
    const res = await app.inject({ method: 'GET', url: '/api/pods/project-does-not-exist/raw' });
    expect(res.statusCode).toBe(404);
  });
});
