import type { NodeStatus, Priority } from '@notepod/shared';

export interface NodeMeta {
  id: string; status: NodeStatus; priority: Priority; order: number; group: string; ddl: string;
}

const META_RE = /<!--\s*node:\s*(.*?)\s*-->/;

export function parseNodeMeta(comment: string): NodeMeta {
  const m = comment.match(META_RE);
  if (!m) throw new Error('invalid node meta comment');
  const kv: Record<string, string> = {};
  for (const pair of m[1].split(/\s+/)) {
    const eq = pair.indexOf('=');
    if (eq === -1) continue;
    kv[pair.slice(0, eq)] = pair.slice(eq + 1);
  }
  return {
    id: kv.id ?? '',
    status: (kv.status as NodeStatus) ?? 'todo',
    priority: (kv.priority as Priority) ?? 'normal',
    order: Number(kv.order ?? 0),
    group: kv.group ?? '',
    ddl: kv.ddl ?? '',
  };
}

export function serializeNodeMeta(m: NodeMeta): string {
  return `<!-- node: id=${m.id} status=${m.status} priority=${m.priority} order=${m.order} group=${m.group.replace(/\s+/g, '')} ddl=${m.ddl} -->`;
}
