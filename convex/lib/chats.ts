import { shorten } from '../checks/moduleText';
import { CHAT_MESSAGE_TOO_LONG_MESSAGE, USER_MESSAGE_MAX_LENGTH } from './chat';
import { isQuotePart, readQuoteText } from './chatHistory';
import { EMPTY_MESSAGE_MESSAGE, readImageIds } from './chatImages';

import type { UIMessage } from 'ai';
import type { ChatCourseLink, ChatOwnership, MasteryResultRow } from './types';
import type { StoredChatMessage, TurnInput } from './types';

export const CHAT_TITLE_MAX_LENGTH = 80;

export const NEW_CHAT_TITLE = 'New chat';

export const QUOTE_MAX_LENGTH = 1200;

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

export function readTurnInput(parts: unknown[]): TurnInput {
  const images = readImageIds(parts);
  if (images.kind === 'rejected') return { kind: 'rejected', status: 400, message: images.message };
  const text = readUserText(parts);
  if (!text && images.imageIds.length === 0) return { kind: 'rejected', status: 400, message: EMPTY_MESSAGE_MESSAGE };
  if (text.length > USER_MESSAGE_MAX_LENGTH) {
    return { kind: 'rejected', status: 413, message: CHAT_MESSAGE_TOO_LONG_MESSAGE };
  }
  return { kind: 'accepted', text, imageIds: images.imageIds };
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
  const quote = readQuoteText(row.parts);
  const parts = row.parts.filter((part) => !isQuotePart(part)) as UIMessage['parts'];
  const id = row.clientMessageId ?? row._id;
  if (!quote) return { id, role: row.role, parts };
  return { id, role: row.role, parts, metadata: { custom: { quote: { text: quote, messageId: id } } } };
}

export function readQuoteFromMetadata(metadata: unknown): string | null {
  const custom = (metadata as { custom?: { quote?: { text?: unknown } } } | null)?.custom;
  const text = custom?.quote?.text;
  if (typeof text !== 'string') return null;
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat ? flat.slice(0, QUOTE_MAX_LENGTH) : null;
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
