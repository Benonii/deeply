import { useMemo } from 'react';
import { AssistantRuntimeProvider, AuiConfig, Suggestions } from '@assistant-ui/react';
import { navigateTo } from '@farm.js/core/client';

import { readChatPath } from '../lib/routes';
import { ChatLayout } from './ChatLayout';
import { useChatListRuntime } from './chatRuntime';
import { CHAT_SUGGESTIONS } from './layout';

import type { ChatPage } from '../types';

interface ChatWorkspaceProps {
  routeChatId: string | undefined;
  page?: ChatPage;
}

export const ChatWorkspace = ({ routeChatId, page }: ChatWorkspaceProps) => {
  const runtime = useChatListRuntime(routeChatId, (chatId) => {
    navigateTo(chatId ? readChatPath(chatId) : '/', { replace: routeChatId === undefined });
  });
  const config = useMemo(() => AuiConfig({ suggestions: Suggestions(CHAT_SUGGESTIONS) }), []);
  return (
    <AssistantRuntimeProvider runtime={runtime} config={config}>
      <ChatLayout routeChatId={routeChatId} page={page} />
    </AssistantRuntimeProvider>
  );
};
