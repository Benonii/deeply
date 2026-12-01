import { useMemo } from 'react';
import { useAui, useRemoteThreadListRuntime } from '@assistant-ui/react';
import { useChatRuntime } from '@assistant-ui/react-ai-sdk';
import { useConvex } from 'convex/react';

import { acceptQuotes } from './chatQuotes';
import { createChatHistoryAdapter, createChatThreadListAdapter } from './chatThreadList';
import { createImageAttachmentAdapter } from './imageAttachmentAdapter';
import { createChatTransport } from './transport';

import type { RuntimeAdapters } from '@assistant-ui/react';

function useChatAdapters(): RuntimeAdapters {
  const aui = useAui();
  const client = useConvex();
  return useMemo(
    () => ({
      history: createChatHistoryAdapter(client, () =>
        aui.threadListItem.source ? aui.threadListItem.getState().remoteId : undefined
      ),
      attachments: acceptQuotes(createImageAttachmentAdapter(client))
    }),
    [aui, client]
  );
}

const chatTransport = createChatTransport();

function useChatThreadRuntime() {
  return useChatRuntime({ transport: chatTransport, joinStrategy: 'none' });
}

export function useChatListRuntime(chatId: string | undefined, onChatIdChange: (chatId: string | undefined) => void) {
  const client = useConvex();
  const adapter = useMemo(() => createChatThreadListAdapter(client, useChatAdapters), [client]);
  return useRemoteThreadListRuntime({
    runtimeHook: useChatThreadRuntime,
    adapter,
    threadId: chatId,
    onThreadIdChange: onChatIdChange
  });
}
