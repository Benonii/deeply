import { readTurnContext } from './turnStore';

import type { SentMessageView } from '../types';

export function buildChatRequestBody(
  chatId: string | undefined,
  messages: readonly SentMessageView[],
  deviceId: string
) {
  return {
    chatId,
    parentMessageId: messages.at(-2)?.id ?? null,
    message: messages.at(-1),
    deviceId,
    ...readTurnContext(chatId, messages)
  };
}
