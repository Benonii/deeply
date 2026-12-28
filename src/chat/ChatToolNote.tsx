import { readToolNote } from './toolNotes';

import type { ToolCallMessagePartProps } from '@assistant-ui/react';

export const ChatToolNote = ({ toolName, result }: ToolCallMessagePartProps) => (
  <p className="chat-tool-note">{readToolNote(toolName, result !== undefined)}</p>
);
