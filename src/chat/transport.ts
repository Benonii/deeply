import { AssistantChatTransport } from '@assistant-ui/react-ai-sdk';

import { fetchConvexAuthToken } from '../lib/api';
import { deviceId } from '../platform/browserLearner';
import { buildChatRequestBody } from './chatRequest';

const CHAT_API_PATH = '/api/chat';

export async function readAuthHeaders(): Promise<Record<string, string>> {
  const token = await fetchConvexAuthToken();
  return token ? { authorization: `Bearer ${token}` } : {};
}

export function createChatTransport() {
  return new AssistantChatTransport({
    api: CHAT_API_PATH,
    headers: readAuthHeaders,
    prepareSendMessagesRequest: ({ id, messages }) => ({ body: buildChatRequestBody(id, messages, deviceId()) })
  });
}
