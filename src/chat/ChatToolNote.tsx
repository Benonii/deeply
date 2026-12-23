import type { ToolCallMessagePartProps } from '@assistant-ui/react';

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

export const ChatToolNote = ({ toolName, result }: ToolCallMessagePartProps) => (
  <p className="chat-tool-note">
    {result === undefined ? (PENDING_LABELS[toolName] ?? DEFAULT_PENDING_LABEL) : (TOOL_LABELS[toolName] ?? toolName)}
  </p>
);
