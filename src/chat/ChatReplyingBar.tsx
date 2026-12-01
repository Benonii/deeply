import { ThreadPrimitive, useAuiState, useThreadViewport } from '@assistant-ui/react';

import { LoaderGrid } from '../components/ai/LoaderGrid';
import { ShimmerText } from '../components/ai/ShimmerText';
import { PaneIcon } from './PaneIcon';
import '../components/ai/ai.css';

export const ChatReplyingBar = () => {
  const isAtBottom = useThreadViewport((state) => state.isAtBottom);
  const isRunning = useAuiState((state) => state.thread.isRunning);
  if (!isRunning || isAtBottom) return null;
  return (
    <div className="chat-replying">
      <div className="chat-replying-pill" role="status">
        <LoaderGrid />
        <ShimmerText text="Replying below" />
        <ThreadPrimitive.ScrollToBottom className="chat-replying-jump" behavior="smooth">
          <PaneIcon name="down" />
          <span>Jump to it</span>
        </ThreadPrimitive.ScrollToBottom>
      </div>
    </div>
  );
};
