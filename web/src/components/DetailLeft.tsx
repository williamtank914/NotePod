import type { TaskNode, NodeBrief, TodoItem } from '@notepod/shared';
import { useStore, applyNodePatch } from '../store.js';
import MarkdownEditor from './MarkdownEditor.js';

export default function DetailLeft() {
  const current = useStore((s) => s.current);
  const selectedNodeId = useStore((s) => s.selectedNodeId);
  const mutate = useStore((s) => s.mutate);

  const node = current?.nodes.find((n) => n.id === selectedNodeId) ?? null;

  if (!node) {
    return (
      <div className="detail-col left">
        <div className="col-h">← 选择一个 Node</div>
      </div>
    );
  }

  const nodeId = node.id;

  // Single-field updates: applyNodePatch spreads the draft node, so safe
  const patch = (p: Partial<TaskNode>) =>
    mutate((proj) => applyNodePatch(proj, nodeId, p));

  // Nested brief update: reads latest node from inside mutate to avoid stale closure
  const patchBrief = (field: keyof NodeBrief, v: string) =>
    mutate((proj) => {
      const n = proj.nodes.find((x) => x.id === nodeId);
      if (!n) return proj;
      return applyNodePatch(proj, nodeId, { brief: { ...n.brief, [field]: v } });
    });

  // Nested todos update: reads latest node from inside mutate to avoid stale closure
  const patchTodos = (fn: (todos: TodoItem[]) => TodoItem[]) =>
    mutate((proj) => {
      const n = proj.nodes.find((x) => x.id === nodeId);
      if (!n) return proj;
      return applyNodePatch(proj, nodeId, { todos: fn(n.todos) });
    });

  return (
    <div className="detail-col left">
      {/* 💭 构思 */}
      <div className="section">
        <div className="col-h">
          <span className="ico">💭</span> 构思
          <span className="ai-hint">
            ✨ AI 帮我补全 <span className="soon">后续</span>
          </span>
        </div>

        <div className="brief-field">
          <div className="bf-label">🎯 要做什么</div>
          <MarkdownEditor
            key={nodeId + ':what'}
            content={node.brief.what}
            onChange={(v) => patchBrief('what', v)}
            className="bf-body"
            placeholder="一句话说清这个 Node 要做的事…"
          />
        </div>

        <div className="brief-field">
          <div className="bf-label">💡 思路 &amp; 可参考方案</div>
          <MarkdownEditor
            key={nodeId + ':approach'}
            content={node.brief.approach}
            onChange={(v) => patchBrief('approach', v)}
            className="bf-body"
            placeholder="你的思路、可参考的方案、对比、链接…"
          />
        </div>

        <div className="brief-field">
          <div className="bf-label">🏁 目标 &amp; 成功标准</div>
          <MarkdownEditor
            key={nodeId + ':goal'}
            content={node.brief.goal}
            onChange={(v) => patchBrief('goal', v)}
            className="bf-body"
            placeholder="做成什么样算成功？最终收益是什么？"
          />
        </div>
      </div>

      {/* ☑️ ToDoList */}
      <div className="section">
        <div className="col-h">
          <span className="ico">☑️</span> ToDoList
        </div>
        <ul className="todo">
          {node.todos.map((t, i) => (
            <li key={i} className={t.done ? 'done' : ''}>
              <input
                type="checkbox"
                checked={t.done}
                onChange={() => patchTodos((ts) => ts.map((x, j) => j === i ? { ...x, done: !x.done } : x))}
              />
              <input
                type="text"
                value={t.text}
                onChange={(e) => {
                  const val = e.target.value;
                  patchTodos((ts) => ts.map((x, j) => j === i ? { ...x, text: val } : x));
                }}
                style={{ flex: 1, border: 'none', background: 'transparent', outline: 'none' }}
              />
              <span
                onClick={() => patchTodos((ts) => ts.filter((_, j) => j !== i))}
                style={{ cursor: 'pointer', color: 'var(--text-3)' }}
              >
                ×
              </span>
            </li>
          ))}
        </ul>
        <div
          className="add-todo"
          onClick={() => patchTodos((ts) => [...ts, { text: '', done: false }])}
        >
          ＋ 添加待办
        </div>
      </div>

      {/* 📝 进展记录 */}
      <div className="section">
        <div className="col-h">
          <span className="ico">📝</span> 进展记录
        </div>
        <MarkdownEditor
          key={nodeId + ':progress'}
          content={node.progress}
          onChange={(v) => patch({ progress: v })}
          className="richtext"
          placeholder="记录执行过程…"
          withToolbar
        />
      </div>
    </div>
  );
}
