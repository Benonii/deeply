import { ThreadListPrimitive } from '@assistant-ui/react';
import { useConvexAuth } from 'convex/react';

import { ChatListItem } from './ChatListItem';

import type { ChatListRow } from '../../convex/lib/types';

interface ChatListProps {
  rows: ChatListRow[] | undefined;
  onNavigate: () => void;
}

const SKELETON_WIDTHS = ['82%', '64%', '73%'];

export const ChatList = ({ rows, onNavigate }: ChatListProps) => {
  const { isLoading, isAuthenticated } = useConvexAuth();
  if (isLoading || (isAuthenticated && rows === undefined)) {
    return (
      <div className="chat-items" aria-hidden>
        {SKELETON_WIDTHS.map((width) => (
          <span key={width} className="skel skel-nav" style={{ width }} />
        ))}
      </div>
    );
  }
  if (!isAuthenticated) return <p className="chat-side-note">Sign in and your chats stay here.</p>;
  if (rows?.length === 0) {
    return <p className="chat-side-note">No chats yet. Ask for a course and its chat shows up here.</p>;
  }
  return (
    <div className="chat-items">
      <ThreadListPrimitive.Items>{() => <ChatListItem onNavigate={onNavigate} />}</ThreadListPrimitive.Items>
    </div>
  );
};
