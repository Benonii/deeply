import { ThreadListItemPrimitive, useAuiState } from '@assistant-ui/react';

import { NEW_CHAT_TITLE } from '../../convex/lib/chats';
import { ChatFoldToggle } from './ChatFoldToggle';
import { ChatRowStatus } from './ChatRowStatus';
import { useChatRows } from './chatHooks';
import { useExpandedChatIds } from './chatFolds';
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
  const expandedChatIds = useExpandedChatIds();
  const row = chatId ? rowsByID.get(chatId) : undefined;
  const parentRow = readListedParent(row, rowsByID);
  const subCourseCount = chatId ? (subCoursesByParent.get(chatId)?.length ?? 0) : 0;
  const isExpanded = chatId ? expandedChatIds.has(chatId) : false;
  const title = row?.title ?? NEW_CHAT_TITLE;
  const course = row?.course ?? null;
  const readyPercent = course?.status.kind === 'ready' ? (readChatRowProgress(course).percent ?? 0) : null;
  const isBuilding = course?.status.kind === 'building';
  return (
    <ThreadListItemPrimitive.Root
      className={`chat-item ${parentRow ? 'is-sub-course' : ''} ${subCourseCount > 0 ? 'has-sub-courses' : ''} ${subCourseCount > 0 && !isExpanded ? 'is-folded' : ''}`}
      hidden={parentRow ? !expandedChatIds.has(String(parentRow.id)) : false}
      style={readCourseColorStyle(course)}
    >
      <ThreadListItemPrimitive.Trigger
        className="chat-item-trigger"
        title={title}
        aria-label={readChatItemLabel(title, course)}
        onClick={() => onOpenChat(chatId)}
      >
        <CourseMark title={title} course={course} isSubCourse={parentRow !== undefined} />
        <span className="chat-item-title">
          <ThreadListItemPrimitive.Title fallback={NEW_CHAT_TITLE} />
        </span>
        {readyPercent !== null && <CourseProgressRing percent={readyPercent} />}
        {isBuilding && <span className="chat-item-spinner" title="Building" aria-hidden />}
        {chatId && readyPercent === null && !isBuilding && <ChatRowStatus chatId={chatId} />}
      </ThreadListItemPrimitive.Trigger>
      {chatId && subCourseCount > 0 && (
        <span className="chat-item-tools">
          <ChatFoldToggle chatId={chatId} title={title} isExpanded={isExpanded} />
        </span>
      )}
    </ThreadListItemPrimitive.Root>
  );
};
