import type { MessagePart, ReplyChunk, ShownMessage } from '../types';

const DATA_CHUNK_PREFIX = 'data-';

function findLastIndex(parts: MessagePart[], isWanted: (part: MessagePart) => boolean): number {
  return parts.reduce((found, part, index) => (isWanted(part) ? index : found), -1);
}

function replacePart(reply: ShownMessage, index: number, nextPart: MessagePart): ShownMessage {
  return { ...reply, parts: reply.parts.map((part, partIndex) => (partIndex === index ? nextPart : part)) };
}

function changeText(reply: ShownMessage, chunk: ReplyChunk): ShownMessage {
  const index = findLastIndex(reply.parts, (part) => part.type === 'text' && part.streamId === chunk.id);
  const shownPart = reply.parts[index];
  if (!shownPart) return reply;
  const text = `${shownPart.text ?? ''}${chunk.delta ?? ''}`;
  const state = chunk.type === 'text-end' ? 'done' : 'streaming';
  return replacePart(reply, index, { ...shownPart, text, state });
}

function changeTool(reply: ShownMessage, chunk: ReplyChunk, change: Partial<MessagePart>): ShownMessage {
  const index = reply.parts.findIndex((part) => part.toolCallId === chunk.toolCallId);
  const shownPart = reply.parts[index];
  if (shownPart) return replacePart(reply, index, { ...shownPart, ...change });
  if (typeof chunk.toolName !== 'string') return reply;
  const addedPart = { type: `tool-${chunk.toolName}`, toolCallId: chunk.toolCallId, ...change };
  return { ...reply, parts: [...reply.parts, addedPart] };
}

function addPart(reply: ShownMessage, part: MessagePart): ShownMessage {
  return { ...reply, parts: [...reply.parts, part] };
}

export function applyReplyChunk(reply: ShownMessage, chunk: ReplyChunk): ShownMessage {
  switch (chunk.type) {
    case 'start':
      return typeof chunk.messageId === 'string' ? { ...reply, id: chunk.messageId } : reply;
    case 'text-start':
      return addPart(reply, { type: 'text', streamId: chunk.id, text: '', state: 'streaming' });
    case 'text-delta':
    case 'text-end':
      return changeText(reply, chunk);
    case 'tool-input-start':
      return changeTool(reply, chunk, { state: 'input-streaming' });
    case 'tool-input-available':
      return changeTool(reply, chunk, { state: 'input-available', input: chunk.input });
    case 'tool-input-error':
    case 'tool-output-error':
      return changeTool(reply, chunk, { state: 'output-error' });
    case 'tool-output-available':
      return changeTool(reply, chunk, { state: 'output-available', output: chunk.output });
    case 'source-url':
      return addPart(reply, { type: 'source-url', url: chunk.url, title: chunk.title });
    default:
      return chunk.type.startsWith(DATA_CHUNK_PREFIX) && chunk.transient !== true
        ? addPart(reply, { type: chunk.type, data: chunk.data })
        : reply;
  }
}
