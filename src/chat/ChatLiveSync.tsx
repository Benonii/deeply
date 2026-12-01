import { useEffect, useRef } from 'react';
import { useAuiState } from '@assistant-ui/react';
import { useAISDKChat } from '@assistant-ui/react-ai-sdk';
import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { useActiveChatId } from './chatHooks';
import { readRecoveredMessages, recordWithdrawnIds, syncShownMessages } from './liveSync';

import type { UIMessage } from 'ai';

const BUSY_STATUSES = new Set(['submitted', 'streaming']);

interface LiveSyncMemory {
  chatId: string | undefined;
  everShownIds: Set<string>;
  withdrawnIds: Set<string>;
  previousLatestIds: string[];
}

function createMemory(chatId: string | undefined): LiveSyncMemory {
  return { chatId, everShownIds: new Set(), withdrawnIds: new Set(), previousLatestIds: [] };
}

export const ChatLiveSync = () => {
  const chatId = useActiveChatId();
  const chat = useAISDKChat();
  const isLoading = useAuiState((state) => state.thread.isLoading);
  const latest = useQuery(anyApi.chatLive.listLatest, chatId ? { chatId } : 'skip') as UIMessage[] | undefined;
  const memory = useRef(createMemory(chatId));
  const isBusy = !chat || isLoading || BUSY_STATUSES.has(chat.status);
  const hasFailed = chat?.status === 'error';
  const shownIds = chat?.messages.map((message) => message.id).join(' ') ?? '';
  useEffect(() => {
    if (memory.current.chatId !== chatId) memory.current = createMemory(chatId);
    const { everShownIds, withdrawnIds } = memory.current;
    recordWithdrawnIds(everShownIds, withdrawnIds, shownIds ? shownIds.split(' ') : []);
  }, [chatId, shownIds]);
  useEffect(() => {
    if (!chat || !latest || isBusy || memory.current.chatId !== chatId) return;
    const { previousLatestIds, withdrawnIds } = memory.current;
    memory.current.previousLatestIds = latest.map((message) => message.id);
    const sync = (shown: UIMessage[]) => syncShownMessages({ shown, latest, previousLatestIds, withdrawnIds });
    if (sync(chat.messages) !== chat.messages) chat.setMessages(sync);
  }, [chat, chatId, latest, isBusy]);
  useEffect(() => {
    if (!chat || !latest || !hasFailed || memory.current.chatId !== chatId) return;
    const recovered = readRecoveredMessages(chat.messages, latest);
    if (!recovered) return;
    chat.setMessages(recovered);
    chat.clearError();
  }, [chat, chatId, latest, hasFailed]);
  return null;
};
