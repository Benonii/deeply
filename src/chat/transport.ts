import { AssistantChatTransport } from '@assistant-ui/react-ai-sdk';

import { CHAT_ID_HEADER } from '../../convex/lib/chat';
import { fetchConvexAuthToken } from '../lib/api';

import type { ChatTransportOptions } from '../types';

const CHAT_API_PATH = '/api/chat';

async function readAuthHeaders(): Promise<Record<string, string>> {
  const token = await fetchConvexAuthToken();
  return token ? { authorization: `Bearer ${token}` } : {};
}

export function createChatTransport({ readChatId, onChatStarted }: ChatTransportOptions) {
  return new AssistantChatTransport({
    api: CHAT_API_PATH,
    headers: readAuthHeaders,
    prepareSendMessagesRequest: ({ messages }) => ({
      body: { chatId: readChatId() ?? undefined, message: messages.at(-1) }
    }),
    fetch: async (input, init) => {
      const response = await fetch(input, init);
      const chatId = response.headers.get(CHAT_ID_HEADER);
      if (chatId) onChatStarted(chatId);
      return response;
    }
  });
}
