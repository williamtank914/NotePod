import type { TaskNode, NodeBrief } from '@notepod/shared';
import { useStore, applyNodePatch, toggleTodo } from '../store.js';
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

  const patch = (p: Partial<TaskNode>) => {
    if (node) mutate((proj) => applyNodePatch(proj, node.id, p));
  };

  const patchBrief = (p: Partial<NodeBrief>) => {
    if (node) patch({ brief: { ...node.brief, ...p } });
  };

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
            key={node.id + ':what'}
            content={node.brief.what}
            onChange={(v) => patchBrief({ what: v })}
            className="bf-body"
          />
        </div>

        <div className="brief-field">
          <div className="bf-label">💡 思路 &amp; 可参考方案</div>
          <MarkdownEditor
            key={node.id + ':approach'}
            content={node.brief.approach}
            onChange={(v) => patchBrief({ approach: v })}
            className="bf-body"
          />
        </div>

        <div className="brief-field">
          <div className="bf-label">🏁 目标 &amp; 成功标准</div>
          <MarkdownEditor
            key={node.id + ':goal'}
            content={node.brief.goal}
            onChange={(v) => patchBrief({ goal: v })}
            className="bf-body"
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
                onChange={() => mutate((p) => toggleTodo(p, node.id, i))}
              />
              <input
                value={t.text}
                onChange={(e) =>
                  patch({
                    todos: node.todos.map((x, j) =>
                      j === i ? { ...x, text: e.target.value } : x
                    ),
                  })
                }
                style={{ flex: 1, border: 'none', background: 'transparent', outline: 'none' }}
              />
              <span
                onClick={() =>
                  patch({ todos: node.todos.filter((_, j) => j !== i) })
                }
                style={{ cursor: 'pointer', color: 'var(--text-3)' }}
              >
                ×
              </span>
            </li>
          ))}
        </ul>
        <div
          className="add-todo"
          onClick={() => patch({ todos: [...node.todos, { text: '', done: false }] })}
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
          key={node.id + ':progress'}
          content={node.progress}
          onChange={(v) => patch({ progress: v })}
          className="richtext"
          withToolbar
        />
      </div>
    </div>
  );
}
