import { describe, it, expect } from 'vitest';
import { parseNodeMeta, serializeNodeMeta } from './meta.js';

describe('node meta comment', () => {
  it('parses a full meta comment', () => {
    const c = '<!-- node: id=node-1 status=doing priority=urgent order=2 group=g1 ddl=2026-06-10 -->';
    expect(parseNodeMeta(c)).toEqual({
      id: 'node-1', status: 'doing', priority: 'urgent', order: 2, group: 'g1', ddl: '2026-06-10',
    });
  });

  it('parses empty group and ddl', () => {
    const c = '<!-- node: id=node-2 status=todo priority=normal order=1 group= ddl= -->';
    expect(parseNodeMeta(c)).toEqual({
      id: 'node-2', status: 'todo', priority: 'normal', order: 1, group: '', ddl: '',
    });
  });

  it('serialize then parse is identity', () => {
    const meta = { id: 'node-3', status: 'done', priority: 'low', order: 5, group: '', ddl: '2026-07-01' } as const;
    expect(parseNodeMeta(serializeNodeMeta(meta))).toEqual(meta);
  });
});
