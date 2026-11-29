import { useEffect } from 'react';
import { useAuiState } from '@assistant-ui/react';
import { useAISDKChat } from '@assistant-ui/react-ai-sdk';
import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { useActiveChatId } from './chatHooks';

import type { UIMessage } from 'ai';

const BUSY_STATUSES = new Set(['submitted', 'streaming']);

export const ChatLiveSync = () => {
  const chatId = useActiveChatId();
  const chat = useAISDKChat();
  const isLoading = useAuiState((state) => state.thread.isLoading);
  const pushed = useQuery(anyApi.chatPushes.listPushed, chatId ? { chatId } : 'skip') as UIMessage[] | undefined;
  const isBusy = !chat || isLoading || BUSY_STATUSES.has(chat.status);
  const shownIds = chat?.messages.map((message) => message.id).join(' ') ?? '';
  useEffect(() => {
    if (!chat || !pushed || isBusy) return;
    const shown = new Set(shownIds.split(' '));
    const fresh = pushed.filter((message) => !shown.has(message.id));
    if (fresh.length === 0) return;
    chat.setMessages((current) => [
      ...current,
      ...fresh.filter((message) => !current.some((existing) => existing.id === message.id))
    ]);
  }, [chat, pushed, isBusy, shownIds]);
  return null;
};
