import { AuiIf, ComposerPrimitive, ThreadPrimitive } from '@assistant-ui/react';

import { LessonContext } from '../engine/lesson';
import { AssistantMessage } from './AssistantMessage';
import { ChatComposer } from './ChatComposer';
import { ChatLiveSync } from './ChatLiveSync';
import { ChatReviewStatus } from './ChatReviewStatus';
import { ChatThreadStart } from './ChatThreadStart';
import { useChatLesson } from './chatLesson';
import { UserMessage } from './UserMessage';
import './images.css';

import type { MessageState } from '@assistant-ui/react';
import type { ChatListRow } from '../../convex/lib/types';

const renderMessage = ({ message }: { message: MessageState }) =>
  message.role === 'user' ? <UserMessage /> : <AssistantMessage />;

interface ChatThreadProps {
  row: ChatListRow | undefined;
}

export const ChatThread = ({ row }: ChatThreadProps) => {
  const { lesson, openCourseLink } = useChatLesson(row);
  return (
    <LessonContext.Provider value={lesson}>
      <ComposerPrimitive.AttachmentDropzone asChild>
        <ThreadPrimitive.Root className="chat" onClickCapture={openCourseLink}>
          <ThreadPrimitive.Viewport className="chat-viewport" autoScroll>
            <div className="chat-column">
              <AuiIf condition={(state) => state.thread.isEmpty}>
                <ChatThreadStart row={row} />
              </AuiIf>
              <ThreadPrimitive.Messages>{renderMessage}</ThreadPrimitive.Messages>
              <AuiIf condition={(state) => state.thread.isRunning}>
                <p className="chat-thinking">Thinking…</p>
              </AuiIf>
              <ChatReviewStatus />
              <ChatLiveSync />
            </div>
          </ThreadPrimitive.Viewport>
          <div className="chat-dock">
            <div className="chat-column">
              <ChatComposer />
            </div>
          </div>
        </ThreadPrimitive.Root>
      </ComposerPrimitive.AttachmentDropzone>
    </LessonContext.Provider>
  );
};
