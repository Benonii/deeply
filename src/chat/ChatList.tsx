import { ThreadListPrimitive } from '@assistant-ui/react';
import { useConvexAuth } from 'convex/react';

import { ChatListItem } from './ChatListItem';
import { ChatListSkeleton } from './ChatListSkeleton';

import type { ChatListRow } from '../../convex/lib/types';

interface ChatListProps {
  rows: ChatListRow[] | undefined;
  onOpenChat: (chatId: string | undefined) => void;
}

export const ChatList = ({ rows, onOpenChat }: ChatListProps) => {
  const { isLoading, isAuthenticated } = useConvexAuth();
  if (isLoading || (isAuthenticated && rows === undefined)) {
    return <ChatListSkeleton />;
  }
  if (!isAuthenticated) return <p className="chat-side-note">Sign in and your chats stay here.</p>;
  if (rows?.length === 0) {
    return <p className="chat-side-note">No chats yet. Ask for a course and its chat shows up here.</p>;
  }
  return (
    <div className="chat-items">
      <ThreadListPrimitive.Items>{() => <ChatListItem onOpenChat={onOpenChat} />}</ThreadListPrimitive.Items>
    </div>
  );
};
