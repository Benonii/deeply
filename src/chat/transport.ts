import { AssistantChatTransport } from '@assistant-ui/react-ai-sdk';

import { fetchConvexAuthToken } from '../lib/api';
import { deviceId } from '../platform/convexClient';
import { readTurnContext } from './turnStore';

const CHAT_API_PATH = '/api/chat';

async function readAuthHeaders(): Promise<Record<string, string>> {
  const token = await fetchConvexAuthToken();
  return token ? { authorization: `Bearer ${token}` } : {};
}

export function createChatTransport() {
  return new AssistantChatTransport({
    api: CHAT_API_PATH,
    headers: readAuthHeaders,
    prepareSendMessagesRequest: ({ id, messages }) => ({
      body: { chatId: id, message: messages.at(-1), deviceId: deviceId(), ...readTurnContext(id, messages) }
    })
  });
}
