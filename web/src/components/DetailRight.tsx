import type { TaskNode } from '@notepod/shared';
import { useStore, applyNodePatch } from '../store.js';
import MarkdownEditor from './MarkdownEditor.js';

export default function DetailRight() {
  const current = useStore((s) => s.current);
  const selectedNodeId = useStore((s) => s.selectedNodeId);
  const mutate = useStore((s) => s.mutate);

  const node = current?.nodes.find((n) => n.id === selectedNodeId) ?? null;

  if (!node) {
    return (
      <div className="detail-col right">
        <div className="col-h">
          <span className="ico">📦</span> 结果产出
        </div>
      </div>
    );
  }

  const patch = (p: Partial<TaskNode>) => {
    if (node) mutate((proj) => applyNodePatch(proj, node.id, p));
  };

  return (
    <div className="detail-col right">
      <div className="col-h">
        <span className="ico">📦</span> 结果产出
      </div>
      <MarkdownEditor
        key={node.id + ':results'}
        content={node.results}
        onChange={(v) => patch({ results: v })}
        className="richtext"
        placeholder="链接、笔记…"
        withToolbar
      />
      <div className="dropzone">
        拖拽文件到此上传附件 <span className="soon">后续</span>
      </div>
    </div>
  );
}
