import { shorten } from '../checks/moduleText';

import type { UIMessage } from 'ai';
import type { ChatCourseLink, ChatOwnership, MasteryResultRow } from './types';
import type { StoredChatMessage } from './types';

export const CHAT_TITLE_MAX_LENGTH = 80;

export const NEW_CHAT_TITLE = 'New chat';

const BUILTIN_COURSE_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;

const FINISHED_TOOL_STATES = new Set(['output-available', 'output-error']);

type MessagePart = UIMessage['parts'][number];

export function readChatTitle(text: string): string {
  const title = shorten(text, CHAT_TITLE_MAX_LENGTH);
  return title.length > 0 ? title : NEW_CHAT_TITLE;
}

export function readUserText(parts: unknown[]): string {
  return parts
    .filter(isTextPart)
    .map((part) => part.text)
    .join('\n')
    .trim();
}

export function readOwnedChat<Chat extends ChatOwnership>(chat: Chat | null, ownerId: string): Chat | null {
  return chat?.ownerId === ownerId ? chat : null;
}

export function hasCourse(chat: ChatCourseLink): boolean {
  return chat.courseId !== undefined || chat.requestId !== undefined;
}

export function isBuiltinCourseId(courseId: string): boolean {
  return BUILTIN_COURSE_ID_PATTERN.test(courseId);
}

export function countPassedConcepts(rows: MasteryResultRow[]): number {
  return rows.filter((row) => row.lastResult === 'pass').length;
}

export function readSavableParts(parts: UIMessage['parts']): UIMessage['parts'] {
  const savable = parts.filter(isSavablePart);
  return savable.some((part) => part.type !== 'step-start') ? savable : [];
}

export function toUIMessage(row: StoredChatMessage): UIMessage {
  return { id: row._id, role: row.role, parts: row.parts as UIMessage['parts'] };
}

function isTextPart(part: unknown): part is { type: 'text'; text: string } {
  if (typeof part !== 'object' || part === null) return false;
  const candidate = part as { type?: unknown; text?: unknown };
  return candidate.type === 'text' && typeof candidate.text === 'string';
}

function isSavablePart(part: MessagePart): boolean {
  if (part.type === 'text') return part.text.trim().length > 0;
  if (part.type === 'step-start') return true;
  if (part.type === 'dynamic-tool' || part.type.startsWith('tool-')) return isFinishedToolPart(part);
  return false;
}

function isFinishedToolPart(part: MessagePart): boolean {
  return 'state' in part && FINISHED_TOOL_STATES.has(String(part.state));
}
