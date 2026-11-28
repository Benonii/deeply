import { useMemo, useRef, useState } from 'react';
import { AssistantRuntimeProvider } from '@assistant-ui/react';
import { useChatRuntime } from '@assistant-ui/react-ai-sdk';

import { showChatInAddressBar } from '../lib/routes';
import { ChatThread } from './ChatThread';
import { createChatTransport } from './transport';

import type { UIMessage } from 'ai';

interface ChatSessionProps {
  chatId: string | null;
  requestId: string | null;
  savedMessages: UIMessage[];
}

export const ChatSession = ({ chatId, requestId, savedMessages }: ChatSessionProps) => {
  const chatIdRef = useRef(chatId);
  const transport = useMemo(
    () =>
      createChatTransport({
        readChatId: () => chatIdRef.current,
        onChatStarted: (startedChatId) => {
          if (chatIdRef.current) return;
          chatIdRef.current = startedChatId;
          showChatInAddressBar(startedChatId);
        }
      }),
    []
  );
  const [initialMessages] = useState(savedMessages);
  const runtime = useChatRuntime({ transport, messages: initialMessages });
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ChatThread requestId={requestId} />
    </AssistantRuntimeProvider>
  );
};
