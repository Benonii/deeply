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
  const latest = useQuery(anyApi.chatLive.listLatest, chatId ? { chatId } : 'skip') as UIMessage[] | undefined;
  const isBusy = !chat || isLoading || BUSY_STATUSES.has(chat.status);
  const shownIds = chat?.messages.map((message) => message.id).join(' ') ?? '';
  useEffect(() => {
    if (!chat || !latest || isBusy) return;
    const shown = new Set(shownIds.split(' '));
    const unseen = latest.filter((message) => !shown.has(message.id));
    if (unseen.length === 0) return;
    chat.setMessages((current) => [
      ...current,
      ...unseen.filter((message) => !current.some((existing) => existing.id === message.id))
    ]);
  }, [chat, latest, isBusy, shownIds]);
  return null;
};
