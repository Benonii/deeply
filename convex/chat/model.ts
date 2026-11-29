import { streamText } from 'ai';

import { selectModel } from '../lib/model';
import { CHAT_SYSTEM_PROMPT } from './prompt';
import { fakeChatModel, isChatFake } from './fake';

import type { ModelMessage, SystemModelMessage } from 'ai';
import type { ChatContext } from './types';

const CACHED_PROVIDER_OPTIONS = { anthropic: { cacheControl: { type: 'ephemeral' } } };

export function selectChatModel() {
  if (isChatFake()) return { model: fakeChatModel(), providerOptions: undefined };
  return selectModel('low');
}

export function buildChatInstructions(context: ChatContext, extra = ''): SystemModelMessage[] {
  const stable = [CHAT_SYSTEM_PROMPT, context.brief].filter((text) => text.length > 0).join('\n\n');
  const situation = [context.situation, extra].filter((text) => text.length > 0).join('\n\n');
  return [
    { role: 'system', content: stable, providerOptions: CACHED_PROVIDER_OPTIONS },
    ...(situation ? [{ role: 'system' as const, content: situation }] : [])
  ];
}

export async function generateChatText(
  instructions: string | SystemModelMessage[],
  messages: ModelMessage[],
  maxOutputTokens: number
): Promise<string> {
  const { model, providerOptions } = selectChatModel();
  const stream = streamText({ model, providerOptions, instructions, messages, maxOutputTokens, maxRetries: 2 });
  return (await stream.text).trim();
}

export function logChatContext(label: string, chatId: string, context: ChatContext) {
  console.log(`${label} ${JSON.stringify({ chatId, parts: context.parts })}`);
}
