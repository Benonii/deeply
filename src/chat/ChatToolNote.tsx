import type { ToolCallMessagePartProps } from '@assistant-ui/react';

const TOOL_LABELS: Record<string, string> = {
  read_module: 'Read a module of the course',
  search_course: 'Searched the course'
};

export const ChatToolNote = ({ toolName, result }: ToolCallMessagePartProps) => (
  <p className="chat-tool-note">{result === undefined ? 'Reading the course…' : (TOOL_LABELS[toolName] ?? toolName)}</p>
);
