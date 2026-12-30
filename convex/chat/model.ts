import { streamText } from 'ai';

import { selectModel } from '../lib/model';
import { SITUATION_NOTE_TAG } from './contextLayers';
import { CHAT_SYSTEM_PROMPT } from './prompt';
import { fakeChatModel, isChatFake } from './fake';

import type { ModelMessage, SystemModelMessage } from 'ai';
import type { MeteredUsage, ModelEffort } from '../lib/types';
import type { ChatContext, ChatPrompt, ChatTextRequest, ChatTextResult } from './types';

const CACHED_PROVIDER_OPTIONS = { anthropic: { cacheControl: { type: 'ephemeral' } } };

const SHORT_TEXT_EFFORT: ModelEffort = 'low';

export function selectChatModel(effort: ModelEffort, promptCacheKey?: string) {
  if (isChatFake()) return { model: fakeChatModel(), providerOptions: undefined };
  const { model, providerOptions } = selectModel(effort);
  return { model, providerOptions: { ...providerOptions, openai: { ...providerOptions.openai, promptCacheKey } } };
}

function buildChatInstructions(context: ChatContext): SystemModelMessage[] {
  const stable = [CHAT_SYSTEM_PROMPT, context.brief].filter((text) => text.length > 0).join('\n\n');
  return [{ role: 'system', content: stable, providerOptions: CACHED_PROVIDER_OPTIONS }];
}

function markCacheBreakpoint(message: ModelMessage): ModelMessage {
  return { ...message, providerOptions: { ...message.providerOptions, ...CACHED_PROVIDER_OPTIONS } };
}

function placeSituationNote(situation: string, messages: ModelMessage[]): ModelMessage[] {
  const newestUserIndex = messages.map((message) => message.role).lastIndexOf('user');
  const noteIndex = newestUserIndex === -1 ? messages.length : newestUserIndex;
  const history = messages.slice(0, noteIndex);
  const newestHistory = history.at(-1);
  const cachedHistory = newestHistory ? [...history.slice(0, -1), markCacheBreakpoint(newestHistory)] : [];
  const note: ModelMessage[] = situation ? [{ role: 'user', content: situation }] : [];
  return [...cachedHistory, ...note, ...messages.slice(noteIndex)];
}

export function buildChatPrompt(context: ChatContext, messages = context.messages): ChatPrompt {
  return { instructions: buildChatInstructions(context), messages: placeSituationNote(context.situation, messages) };
}

export async function generateChatText(request: ChatTextRequest): Promise<ChatTextResult> {
  const { model, providerOptions } = selectChatModel(SHORT_TEXT_EFFORT, request.promptCacheKey);
  const { instructions, messages, maxOutputTokens } = request;
  const stream = streamText({ model, providerOptions, instructions, messages, maxOutputTokens, maxRetries: 2 });
  return { text: (await stream.text).trim(), usage: await stream.totalUsage };
}

function listImageByteSizes(message: SystemModelMessage | ModelMessage): number[] {
  if (typeof message.content === 'string') return [];
  return message.content.flatMap((part) =>
    part.type === 'file' && part.mediaType.startsWith('image') && part.data instanceof Uint8Array
      ? [part.data.byteLength]
      : []
  );
}

function describeMessage(message: SystemModelMessage | ModelMessage): string {
  const isCached = message.providerOptions?.anthropic?.cacheControl !== undefined;
  const isSituation = typeof message.content === 'string' && message.content.startsWith(`<${SITUATION_NOTE_TAG}>`);
  const imageCount = listImageByteSizes(message).length;
  const role = isSituation ? 'situation' : message.role;
  const label = imageCount > 0 ? `${role}+images:${imageCount}` : role;
  return isCached ? `${label}+cache` : label;
}

export function logChatContext(label: string, chatId: string, context: ChatContext, prompt: ChatPrompt) {
  const messages = [...prompt.instructions, ...prompt.messages];
  const order = messages.map(describeMessage);
  const imageBytes = messages.flatMap(listImageByteSizes);
  console.log(`${label} ${JSON.stringify({ chatId, order, imageBytes, parts: context.parts })}`);
}

export function logChatUsage(chatId: string, usage: MeteredUsage) {
  const tokens = {
    chatId,
    inputTokens: usage.inputTokens ?? null,
    cachedInputTokens: usage.inputTokenDetails?.cacheReadTokens ?? null,
    cacheWriteTokens: usage.inputTokenDetails?.cacheWriteTokens ?? null,
    outputTokens: usage.outputTokens ?? null
  };
  console.log(`chat usage ${JSON.stringify(tokens)}`);
}
