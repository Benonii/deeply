import { ThreadListItemPrimitive, useAuiState } from '@assistant-ui/react';

import { NEW_CHAT_TITLE } from '../../convex/lib/chats';
import { ChatFoldToggle } from './ChatFoldToggle';
import { ChatItemDelete } from './ChatItemDelete';
import { ChatRowStatus } from './ChatRowStatus';
import { useChatRows } from './chatHooks';
import { useFoldedChatIds } from './chatFolds';
import { CourseMark, readCourseColorStyle } from './CourseMark';
import { CourseProgressRing } from './CourseProgressRing';
import { readChatItemLabel, readChatRowProgress } from './chatRows';
import { readListedParent } from './chatTree';

interface ChatListItemProps {
  onOpenChat: (chatId: string | undefined) => void;
}

export const ChatListItem = ({ onOpenChat }: ChatListItemProps) => {
  const chatId = useAuiState((state) => state.threadListItem.remoteId);
  const { rowsByID, subCoursesByParent } = useChatRows();
  const foldedChatIds = useFoldedChatIds();
  const row = chatId ? rowsByID.get(chatId) : undefined;
  const parentRow = readListedParent(row, rowsByID);
  const subCourseCount = chatId ? (subCoursesByParent.get(chatId)?.length ?? 0) : 0;
  const isFolded = chatId ? foldedChatIds.has(chatId) : false;
  const title = row?.title ?? NEW_CHAT_TITLE;
  const course = row?.course ?? null;
  const readyPercent = course?.status.kind === 'ready' ? (readChatRowProgress(course).percent ?? 0) : null;
  const isBuilding = course?.status.kind === 'building';
  return (
    <ThreadListItemPrimitive.Root
      className={`chat-item ${parentRow ? 'is-sub-course' : ''} ${subCourseCount > 0 ? 'has-sub-courses' : ''} ${subCourseCount > 0 && isFolded ? 'is-folded' : ''}`}
      hidden={parentRow ? foldedChatIds.has(String(parentRow.id)) : false}
      style={readCourseColorStyle(course)}
    >
      <ThreadListItemPrimitive.Trigger
        className="chat-item-trigger"
        title={title}
        aria-label={readChatItemLabel(title, course)}
        onClick={() => onOpenChat(chatId)}
      >
        <CourseMark title={title} course={course} />
        <span className="chat-item-title">
          <ThreadListItemPrimitive.Title fallback={NEW_CHAT_TITLE} />
        </span>
        {readyPercent !== null && <CourseProgressRing percent={readyPercent} />}
        {isBuilding && <span className="chat-item-spinner" title="Building" aria-hidden />}
        {chatId && readyPercent === null && !isBuilding && <ChatRowStatus chatId={chatId} />}
      </ThreadListItemPrimitive.Trigger>
      {chatId && (
        <span className="chat-item-tools">
          {subCourseCount > 0 && <ChatFoldToggle chatId={chatId} title={title} isFolded={isFolded} />}
          <ChatItemDelete
            chatId={chatId}
            title={title}
            subCourseCount={subCourseCount}
            courseKind={course?.kind ?? null}
          />
        </span>
      )}
    </ThreadListItemPrimitive.Root>
  );
};
