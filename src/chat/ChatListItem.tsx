import { ThreadListItemPrimitive, useAuiState } from '@assistant-ui/react';

import { NEW_CHAT_TITLE } from '../../convex/lib/chats';
import { ChatRowStatus } from './ChatRowStatus';
import { useChatRows } from './chatHooks';
import { readChatInitials, readChatItemLabel } from './chatRows';

interface ChatListItemProps {
  onOpenChat: (chatId: string | undefined) => void;
}

export const ChatListItem = ({ onOpenChat }: ChatListItemProps) => {
  const chatId = useAuiState((state) => state.threadListItem.remoteId);
  const { rowsByID } = useChatRows();
  const row = chatId ? rowsByID.get(chatId) : undefined;
  const title = row?.title ?? NEW_CHAT_TITLE;
  const course = row?.course ?? null;
  return (
    <ThreadListItemPrimitive.Root className="chat-item">
      <ThreadListItemPrimitive.Trigger
        className="chat-item-trigger"
        title={title}
        aria-label={readChatItemLabel(title, course)}
        onClick={() => onOpenChat(chatId)}
      >
        <span className="chat-item-initial" aria-hidden>
          {readChatInitials(title)}
          {course && <span className={`chat-item-dot is-${course.status.kind}`} />}
        </span>
        <span className="chat-item-title">
          <ThreadListItemPrimitive.Title fallback={NEW_CHAT_TITLE} />
        </span>
        {chatId && <ChatRowStatus chatId={chatId} />}
      </ThreadListItemPrimitive.Trigger>
    </ThreadListItemPrimitive.Root>
  );
};
