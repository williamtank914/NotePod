export const SECTION_KEYS = {
  what: '要做什么',
  approach: '思路 & 可参考方案',
  goal: '目标 & 成功标准',
  todo: 'ToDo',
  progress: '进展记录',
  results: '结果产出',
} as const;

// canonical emit order
export const SECTION_ORDER = [
  SECTION_KEYS.what, SECTION_KEYS.approach, SECTION_KEYS.goal,
  SECTION_KEYS.todo, SECTION_KEYS.progress, SECTION_KEYS.results,
] as const;
