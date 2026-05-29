import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import { randomUUID } from 'node:crypto';
import type { Project } from '@notepod/shared';
import type { Storage } from './storage.js';

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9一-龥]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'project';
}
function today(): string { return new Date().toISOString().slice(0, 10); }

export function buildApp(storage: Storage): FastifyInstance {
  const app = Fastify({ logger: false });
  app.register(cors, { origin: true });

  app.get('/api/info', async () => ({ root: storage.root }));

  app.get('/api/pods', async () => storage.listProjects());

  // Persist project display order. Distinct path (not /api/pods/:id) so it does
  // not collide with the per-project routes.
  app.put('/api/pods-order', async (req, reply) => {
    const { order } = (req.body as { order?: unknown }) ?? {};
    if (!Array.isArray(order) || !order.every((x) => typeof x === 'string')) {
      return reply.code(400).send({ error: 'order must be string[]' });
    }
    await storage.writeOrder(order as string[]);
    return reply.send({ ok: true });
  });

  // Raw project.md text + absolute path (for the in-app "view file on disk" modal).
  // Declared before /api/pods/:id so the more specific path wins.
  app.get('/api/pods/:id/raw', async (req, reply) => {
    const { id } = req.params as { id: string };
    try {
      return await storage.rawProject(id); // { path, content }
    }
    catch { return reply.code(404).send({ error: 'not found' }); }
  });

  app.get('/api/pods/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    try {
      const project = await storage.readProject(id);
      const mtime = await storage.mtimeOf(id);
      return reply.header('X-Notepod-Mtime', String(mtime)).send(project);
    }
    catch { return reply.code(404).send({ error: 'not found' }); }
  });

  app.post('/api/pods', async (req, reply) => {
    const { title } = (req.body as { title?: string }) ?? {};
    const t = title?.trim() || '未命名项目';
    const project: Project = {
      id: `project-${slug(t)}-${randomUUID().slice(0, 8)}`,
      title: t, status: 'active', priority: 'normal',
      created: today(), updated: today(), tags: [], overview: '', nodes: [],
    };
    await storage.writeProject(project);
    const mtime = await storage.mtimeOf(project.id);
    return reply.code(201).header('X-Notepod-Mtime', String(mtime)).send(project);
  });

  app.put('/api/pods/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const project = req.body as Project;
    if (project.id !== id) return reply.code(400).send({ error: 'id mismatch' });
    const base = Number(req.headers['x-notepod-mtime'] ?? 0);
    const actual = await storage.mtimeOf(id);
    if (base && actual && base !== actual) {
      return reply.code(409).send({ error: 'conflict', mtime: actual });
    }
    project.updated = today();
    await storage.writeProject(project);
    const newMtime = await storage.mtimeOf(id);
    return reply.header('X-Notepod-Mtime', String(newMtime)).send(project);
  });

  return app;
}
