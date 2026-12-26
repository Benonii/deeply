import { useRef } from 'react';
import { AuiIf, ComposerPrimitive, ThreadPrimitive } from '@assistant-ui/react';

import { LessonContext } from '../engine/lesson';
import { AssistantMessage } from './AssistantMessage';
import { ChatComposer } from './ChatComposer';
import { ChatConnectionBar } from './ChatConnectionBar';
import { ChatJumpToEnd } from './ChatJumpToEnd';
import { HomeRecentCourses } from './HomeRecentCourses';
import { ChatLiveSync } from './ChatLiveSync';
import { ChatReplyingBar } from './ChatReplyingBar';
import { ChatReviewStatus } from './ChatReviewStatus';
import { ChatSelection } from './ChatSelection';
import { ChatThreadStart } from './ChatThreadStart';
import { PDFCourseDialog } from './PDFCourseDialog';
import { SubCourseDock } from './SubCourseDock';
import { useActiveChatId } from './chatHooks';
import { useChatLesson } from './chatLesson';
import { useChatSpotScroll } from './chatSpotHooks';
import { usePDFChoice } from './pdfCourseHooks';
import { useDockHeight } from './selectionHooks';
import { UserMessage } from './UserMessage';
import './images.css';
import './quotes.css';
import './subCourses.css';
import './voice.css';

import type { MessageState } from '@assistant-ui/react';
import type { ChatListRow } from '../../convex/lib/types';

const renderMessage = ({ message }: { message: MessageState }) =>
  message.role === 'user' ? <UserMessage /> : <AssistantMessage />;

interface ChatThreadProps {
  row: ChatListRow | undefined;
}

export const ChatThread = ({ row }: ChatThreadProps) => {
  const { lesson, openCourseLink, course } = useChatLesson(row);
  const chatId = useActiveChatId();
  const { file: pdfFile, choosePDF, clearPDF, catchDroppedPDF, catchPastedPDF } = usePDFChoice();
  const dockReference = useRef<HTMLDivElement>(null);
  const viewportReference = useRef<HTMLDivElement>(null);
  useDockHeight(dockReference);
  useChatSpotScroll(viewportReference, row ? String(row.id) : undefined, 'thread');
  return (
    <LessonContext.Provider value={lesson}>
      <ComposerPrimitive.AttachmentDropzone asChild disabled={pdfFile !== null} onDropCapture={catchDroppedPDF}>
        <ThreadPrimitive.Root className="chat" onClickCapture={openCourseLink}>
          <ThreadPrimitive.Viewport
            ref={viewportReference}
            className="chat-viewport"
            data-selection-scope
            autoScroll
            scrollToBottomOnRunStart={false}
          >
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
              <ChatReplyingBar />
              <ChatConnectionBar />
              <ChatJumpToEnd viewportReference={viewportReference} />
            </div>
          </ThreadPrimitive.Viewport>
          <ChatSelection chatId={chatId} course={row?.course?.status.kind === 'ready' ? (course ?? null) : null} />
          <div className="chat-dock" ref={dockReference}>
            <div className="chat-column">
              <SubCourseDock chatId={chatId} />
              <ChatComposer onChoosePDF={choosePDF} onPaste={catchPastedPDF} />
              {!row?.requestId && !row?.course && (
                <AuiIf condition={(state) => state.thread.isEmpty}>
                  <HomeRecentCourses />
                </AuiIf>
              )}
            </div>
          </div>
        </ThreadPrimitive.Root>
      </ComposerPrimitive.AttachmentDropzone>
      {pdfFile && <PDFCourseDialog file={pdfFile} onClose={clearPDF} />}
    </LessonContext.Provider>
  );
};
