import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { ChatLoading } from './ChatLoading';
import { ChatMissing } from './ChatMissing';
import { ChatSession } from './ChatSession';

import type { ChatWithMessages } from '../../convex/lib/types';

interface SavedChatProps {
  chatId: string;
}

export const SavedChat = ({ chatId }: SavedChatProps) => {
  const saved = useQuery(anyApi.chats.get, { chatId }) as ChatWithMessages | null | undefined;
  if (saved === undefined) return <ChatLoading />;
  if (saved === null) return <ChatMissing />;
  return <ChatSession chatId={saved.chat.id} requestId={saved.chat.requestId} savedMessages={saved.messages} />;
};
