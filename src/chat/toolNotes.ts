const TOOL_LABELS: Record<string, string> = {
  read_module: 'Read a module of the course',
  search_course: 'Searched the course',
  search_my_courses: 'Searched your courses',
  web_search: 'Searched the web'
};

const PENDING_LABELS: Record<string, string> = {
  search_my_courses: 'Searching your courses…',
  web_search: 'Searching the web…'
};

const DEFAULT_PENDING_LABEL = 'Reading the course…';

export function readToolNote(toolName: string, isDone: boolean): string {
  if (isDone) return TOOL_LABELS[toolName] ?? toolName;
  return PENDING_LABELS[toolName] ?? DEFAULT_PENDING_LABEL;
}
