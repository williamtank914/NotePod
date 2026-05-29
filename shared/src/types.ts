export type Priority = 'urgent' | 'high' | 'normal' | 'low';
export type NodeStatus = 'todo' | 'doing' | 'done';
export type ProjectStatus = 'active' | 'done' | 'archived';

export const PRIORITIES: Priority[] = ['urgent', 'high', 'normal', 'low'];
export const PRIORITY_COLOR: Record<Priority, string> = {
  urgent: '#ef4444', high: '#f59e0b', normal: '#3b82f6', low: '#9ca3af',
};
export const PRIORITY_LABEL: Record<Priority, string> = {
  urgent: '紧急', high: '高', normal: '普通', low: '低',
};
export const STATUS_LABEL: Record<NodeStatus, string> = {
  todo: '待办', doing: '进行中', done: '已完成',
};
export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  active: '进行中', done: '已完成', archived: '已归档',
};

export interface TodoItem { text: string; done: boolean; }

export interface NodeBrief { what: string; approach: string; goal: string; }

export interface TaskNode {
  id: string;
  title: string;
  status: NodeStatus;
  priority: Priority;
  order: number;
  group: string;   // '' = 独立节点
  ddl: string;     // '' 或 'YYYY-MM-DD'
  brief: NodeBrief; // 构思三栏：what/approach/goal（markdown）
  todos: TodoItem[];
  progress: string; // markdown
  results: string;  // markdown（链接/笔记列表）
}

export interface Project {
  id: string;
  title: string;
  status: ProjectStatus;
  priority: Priority;
  created: string;  // 'YYYY-MM-DD'
  updated: string;  // 'YYYY-MM-DD'
  tags: string[];
  overview: string; // # 标题下的项目级说明
  nodes: TaskNode[];
}

export interface ProjectSummary {
  id: string; title: string; status: ProjectStatus;
  nodeCount: number; doneCount: number;
}
