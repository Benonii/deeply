import { ThreadListItemPrimitive, useAuiState } from '@assistant-ui/react';

import { NEW_CHAT_TITLE } from '../../convex/lib/chats';
import { ChatRowStatus } from './ChatRowStatus';

interface ChatListItemProps {
  onNavigate: () => void;
}

export const ChatListItem = ({ onNavigate }: ChatListItemProps) => {
  const chatId = useAuiState((state) => state.threadListItem.remoteId);
  return (
    <ThreadListItemPrimitive.Root className="chat-item">
      <ThreadListItemPrimitive.Trigger className="chat-item-trigger" onClick={onNavigate}>
        <span className="chat-item-title">
          <ThreadListItemPrimitive.Title fallback={NEW_CHAT_TITLE} />
        </span>
        {chatId && <ChatRowStatus chatId={chatId} />}
      </ThreadListItemPrimitive.Trigger>
    </ThreadListItemPrimitive.Root>
  );
};
