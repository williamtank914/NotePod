import type { NodeStatus, Priority } from '@notepod/shared';
import {
  PRIORITIES,
  PRIORITY_COLOR,
  PRIORITY_LABEL,
  STATUS_LABEL,
} from '@notepod/shared';
import { useStore, applyNodePatch } from '../store.js';
import { STATUS_ICON } from '../uiConstants.js';

const STATUSES: NodeStatus[] = ['todo', 'doing', 'done'];

export default function NodeHeader() {
  const current = useStore((s) => s.current);
  const selectedNodeId = useStore((s) => s.selectedNodeId);
  const mutate = useStore((s) => s.mutate);

  const node = current?.nodes.find((n) => n.id === selectedNodeId) ?? null;

  if (!node) {
    return (
      <div className="node-header">
        <div className="breadcrumb">← 选择一个 Node 查看详情</div>
      </div>
    );
  }

  function patch(p: Parameters<typeof applyNodePatch>[2]) {
    if (node) mutate((proj) => applyNodePatch(proj, node.id, p));
  }

  return (
    <div className="node-header">
      <div className="breadcrumb">{current?.title} / Node</div>
      <input
        className="h-title"
        value={node.title}
        onChange={(e) => patch({ title: e.target.value })}
        style={{ border: 'none', background: 'transparent', width: '100%', outline: 'none' }}
      />
      <div className="meta-row">
        <span className="chip">
          <span className="lbl">状态</span>
          <select
            value={node.status}
            onChange={(e) => patch({ status: e.target.value as NodeStatus })}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_ICON[s]} {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </span>

        <span className="chip">
          <span className="lbl">优先级</span>
          <span className="swatch" style={{ background: PRIORITY_COLOR[node.priority] }}></span>
          <select
            value={node.priority}
            onChange={(e) => patch({ priority: e.target.value as Priority })}
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]}
              </option>
            ))}
          </select>
        </span>

        <span className="chip">
          <span className="lbl">DDL</span>
          <input
            type="date"
            value={node.ddl}
            onChange={(e) => patch({ ddl: e.target.value })}
            style={{ border: 'none', background: 'transparent', outline: 'none' }}
          />
        </span>

        <span className="chip">
          <span className="lbl">并行组</span>
          <input
            value={node.group}
            placeholder="—"
            onChange={(e) => patch({ group: e.target.value.replace(/\s+/g, '') })}
            style={{ border: 'none', background: 'transparent', outline: 'none', width: '70px' }}
          />
        </span>
      </div>
    </div>
  );
}
