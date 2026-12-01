import { useEffect, useState } from 'react';
import { ThreadPrimitive, useAuiState } from '@assistant-ui/react';
import { ArrowDown } from 'lucide-react';

import type { RefObject } from 'react';

const SHOW_AFTER_PIXELS = 320;

export const ChatJumpToEnd = ({ viewportReference }: { viewportReference: RefObject<HTMLDivElement | null> }) => {
  const [isFarFromEnd, setIsFarFromEnd] = useState(false);
  const isRunning = useAuiState((state) => state.thread.isRunning);
  useEffect(() => {
    const viewport = viewportReference.current;
    if (!viewport) return;
    const measure = () =>
      setIsFarFromEnd(viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight > SHOW_AFTER_PIXELS);
    measure();
    viewport.addEventListener('scroll', measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    return () => {
      viewport.removeEventListener('scroll', measure);
      observer.disconnect();
    };
  }, [viewportReference]);
  if (isRunning) return null;
  return (
    <div className={`chat-jump-end ${isFarFromEnd ? 'is-shown' : ''}`}>
      <ThreadPrimitive.ScrollToBottom
        className="chat-jump-end-button"
        behavior="smooth"
        aria-label="Jump to the latest message"
        title="Jump to the latest message"
        tabIndex={isFarFromEnd ? 0 : -1}
      >
        <ArrowDown size={16} aria-hidden />
      </ThreadPrimitive.ScrollToBottom>
    </div>
  );
};
