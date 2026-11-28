import { ThreadListItemPrimitive, useAuiState } from '@assistant-ui/react';

import { NEW_CHAT_TITLE } from '../../convex/lib/chats';
import { ChatRowStatus } from './ChatRowStatus';
import { useChatRows } from './chatHooks';

interface ChatListItemProps {
  onOpenChat: (chatId: string | undefined) => void;
}

function readInitial(title: string | undefined): string {
  return (title ?? NEW_CHAT_TITLE).trim().charAt(0).toUpperCase();
}

export const ChatListItem = ({ onOpenChat }: ChatListItemProps) => {
  const chatId = useAuiState((state) => state.threadListItem.remoteId);
  const { rowsByID } = useChatRows();
  const title = chatId ? rowsByID.get(chatId)?.title : undefined;
  return (
    <ThreadListItemPrimitive.Root className="chat-item">
      <ThreadListItemPrimitive.Trigger className="chat-item-trigger" title={title} onClick={() => onOpenChat(chatId)}>
        <span className="chat-item-initial" aria-hidden>
          {readInitial(title)}
        </span>
        <span className="chat-item-title">
          <ThreadListItemPrimitive.Title fallback={NEW_CHAT_TITLE} />
        </span>
        {chatId && <ChatRowStatus chatId={chatId} />}
      </ThreadListItemPrimitive.Trigger>
    </ThreadListItemPrimitive.Root>
  );
};
