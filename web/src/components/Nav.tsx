import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { CSSProperties } from 'react';
import type { TaskNode, ProjectSummary } from '@notepod/shared';
import { useStore, reorderNodes } from '../store.js';
import { STATUS_ICON } from '../uiConstants.js';

// ---- NodeRow ----------------------------------------------------------------

interface NodeRowProps {
  n: TaskNode;
  selected: boolean;
  onSelect: (id: string) => void;
}

function NodeRow({ n, selected, onSelect }: NodeRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: n.id });

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : undefined,
  };

  const doneTodos = n.todos.filter((t) => t.done).length;

  const classes = [
    'node',
    selected ? 'selected' : '',
    n.status === 'done' ? 'done' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={classes}
      data-priority={n.priority}
      ref={setNodeRef}
      style={style}
      {...attributes}
      onClick={() => onSelect(n.id)}
    >
      <span className="colorbar"></span>
      <div className="node-main">
        <div className="node-titlerow">
          <span
            className="handle"
            {...listeners}
            onClick={(e) => e.stopPropagation()}
          >
            ⠿
          </span>
          <span className="status-ico">{STATUS_ICON[n.status]}</span>
          <span className="title">{n.title}</span>
          {n.group && <span className="grp">∥</span>}
          {n.todos.length > 0 && (
            <span className="todo-mini">
              ☑ {doneTodos}/{n.todos.length}
            </span>
          )}
          {n.ddl && <span className="ddl-chip">{n.ddl.slice(5)}</span>}
        </div>
        <div className={'node-desc' + (n.brief.what ? '' : ' empty')}>
          {n.brief.what || '点击补充：这个 Node 要做什么…'}
        </div>
      </div>
    </div>
  );
}

// ---- NodeChain --------------------------------------------------------------

interface NodeChainProps {
  onSelect: (id: string) => void;
  selectedNodeId: string | null;
}

function NodeChain({ onSelect, selectedNodeId }: NodeChainProps) {
  const current = useStore((s) => s.current);
  const mutate = useStore((s) => s.mutate);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  if (!current) return null;

  function handleDragEnd(event: DragEndEvent) {
    // Read the freshest state, not the render-time closure, in case `current`
    // changed mid-drag (e.g. a loadList response landed).
    const latest = useStore.getState().current;
    if (!latest) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = latest.nodes.findIndex((n) => n.id === active.id);
    const to = latest.nodes.findIndex((n) => n.id === over.id);
    if (from === -1 || to === -1) return;
    mutate((p) => reorderNodes(p, from, to));
  }

  const items = current.nodes.map((n) => n.id);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        <div className="node-list">
          {current.nodes.map((n, i) => {
            const prevGroup = i > 0 ? current.nodes[i - 1].group : '';
            const showBracket =
              n.group !== '' && n.group !== prevGroup;
            return (
              <div key={n.id}>
                {showBracket && (
                  <div className="parallel-bracket">∥ {n.group}</div>
                )}
                <NodeRow
                  n={n}
                  selected={n.id === selectedNodeId}
                  onSelect={onSelect}
                />
              </div>
            );
          })}
        </div>
      </SortableContext>
    </DndContext>
  );
}

// ---- SortableProject --------------------------------------------------------

interface SortableProjectProps {
  s: ProjectSummary;
  isActive: boolean;
}

function SortableProject({ s, isActive }: SortableProjectProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: s.id });
  const openProject = useStore((st) => st.openProject);
  const selectNode = useStore((st) => st.selectNode);
  const addNode = useStore((st) => st.addNode);
  const selectedNodeId = useStore((st) => st.selectedNodeId);

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : undefined,
  };

  return (
    <div
      className={'project' + (isActive ? ' active' : '')}
      ref={setNodeRef}
      style={style}
      {...attributes}
    >
      <div className="project-row" onClick={() => openProject(s.id)}>
        <span
          className="phandle"
          {...listeners}
          onClick={(e) => e.stopPropagation()}
        >
          ⠿
        </span>
        <span className="caret">▾</span>
        <span>{s.title}</span>
        <span className="count">
          {s.doneCount}/{s.nodeCount}
        </span>
      </div>
      {isActive && (
        <>
          <NodeChain onSelect={selectNode} selectedNodeId={selectedNodeId} />
          <div className="add-node" onClick={() => addNode()}>＋ 新建 Node</div>
        </>
      )}
    </div>
  );
}

// ---- Nav --------------------------------------------------------------------

export default function Nav() {
  const summaries = useStore((s) => s.summaries);
  const current = useStore((s) => s.current);
  const reorderProjects = useStore((s) => s.reorderProjects);
  const createProject = useStore((s) => s.createProject);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  function handleDragEnd(event: DragEndEvent) {
    const list = useStore.getState().summaries;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = list.findIndex((p) => p.id === active.id);
    const to = list.findIndex((p) => p.id === over.id);
    if (from === -1 || to === -1) return;
    reorderProjects(from, to);
  }

  return (
    <aside className="nav">
      <div className="nav-section-title">Projects</div>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={summaries.map((s) => s.id)}
          strategy={verticalListSortingStrategy}
        >
          {summaries.map((s) => (
            <SortableProject key={s.id} s={s} isActive={current?.id === s.id} />
          ))}
        </SortableContext>
      </DndContext>
      <div
        className="add-project"
        onClick={() => {
          const title = window.prompt('项目名称', '未命名项目');
          if (title !== null) createProject(title.trim() || '未命名项目');
        }}
      >
        ＋ 新建 Project
      </div>
    </aside>
  );
}
