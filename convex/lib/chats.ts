import { shorten } from '../checks/moduleText';
import { EMPTY_MESSAGE_MESSAGE, readImageIds } from './chatImages';
import { readQuotes, readTurnTitleText } from './chatQuotes';

import type { UIMessage } from 'ai';
import type { ChatCourseLink, ChatOwnership, MasteryResultRow } from './types';
import type { StoredChatMessage, TurnInput } from './types';

export const CHAT_TITLE_MAX_LENGTH = 80;

export const NEW_CHAT_TITLE = 'New chat';

const FINISHED_TOOL_STATES = new Set(['output-available', 'output-error']);

export const WEB_SEARCH_TOOL_PART = 'tool-web_search';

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

export function readOpeningTitle(parts: unknown[]): string {
  const quotes = readQuotes(parts);
  return readChatTitle(readTurnTitleText(readUserText(parts), quotes.kind === 'read' ? quotes.quotes : []));
}

export function readTurnInput(parts: unknown[]): TurnInput {
  const images = readImageIds(parts);
  if (images.kind === 'rejected') return { kind: 'rejected', status: 400, message: images.message };
  const quotes = readQuotes(parts);
  if (quotes.kind === 'rejected') return { kind: 'rejected', status: 400, message: quotes.message };
  const text = readUserText(parts);
  const isEmpty = !text && images.imageIds.length === 0 && quotes.quotes.length === 0;
  if (isEmpty) return { kind: 'rejected', status: 400, message: EMPTY_MESSAGE_MESSAGE };
  return { kind: 'accepted', text, imageIds: images.imageIds, quotes: quotes.quotes };
}

export function readOwnedChat<Chat extends ChatOwnership>(chat: Chat | null, ownerId: string): Chat | null {
  return chat?.ownerId === ownerId ? chat : null;
}

export function hasCourse(chat: ChatCourseLink): boolean {
  return chat.courseId !== undefined || chat.requestId !== undefined;
}

export function countPassedConcepts(rows: MasteryResultRow[]): number {
  return rows.filter((row) => row.lastResult === 'pass').length;
}

export function readSavableParts(parts: UIMessage['parts']): UIMessage['parts'] {
  const savable = parts.filter(isSavablePart);
  return savable.some((part) => part.type !== 'step-start') ? savable : [];
}

export function toUIMessage(row: StoredChatMessage): UIMessage {
  const message = { id: row.clientMessageId ?? row._id, role: row.role, parts: row.parts as UIMessage['parts'] };
  return row.isCutOff ? { ...message, metadata: { isCutOff: true } } : message;
}

function isTextPart(part: unknown): part is { type: 'text'; text: string } {
  if (typeof part !== 'object' || part === null) return false;
  const candidate = part as { type?: unknown; text?: unknown };
  return candidate.type === 'text' && typeof candidate.text === 'string';
}

function isSavablePart(part: MessagePart): boolean {
  if (part.type === 'text') return part.text.trim().length > 0;
  if (part.type === 'step-start' || part.type === 'source-url') return true;
  if (part.type === WEB_SEARCH_TOOL_PART) return false;
  if (part.type === 'dynamic-tool' || part.type.startsWith('tool-')) return isFinishedToolPart(part);
  return false;
}

function isFinishedToolPart(part: MessagePart): boolean {
  return 'state' in part && FINISHED_TOOL_STATES.has(String(part.state));
}
