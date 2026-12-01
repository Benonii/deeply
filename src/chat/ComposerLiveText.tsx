import { useEffect, useRef } from 'react';
import { useAuiState } from '@assistant-ui/react';

import type { RefObject } from 'react';
import type { LiveTextRange } from '../types';

interface ComposerLiveTextProps {
  pendingRange: LiveTextRange;
  inputReference: RefObject<HTMLTextAreaElement | null>;
}

const LINE_END_KEEPER = '​';

export const ComposerLiveText = ({ pendingRange, inputReference }: ComposerLiveTextProps) => {
  const text = useAuiState((state) => state.composer.text);
  const mirrorReference = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const textarea = inputReference.current;
    const mirror = mirrorReference.current;
    if (!textarea || !mirror) return;
    const followScroll = () => {
      mirror.scrollTop = textarea.scrollTop;
    };
    followScroll();
    textarea.addEventListener('scroll', followScroll);
    return () => textarea.removeEventListener('scroll', followScroll);
  });

  return (
    <div className="chat-input chat-input-live" ref={mirrorReference} aria-hidden>
      {text.slice(0, pendingRange.start)}
      <span className="chat-input-pending">{text.slice(pendingRange.start, pendingRange.end)}</span>
      {text.slice(pendingRange.end)}
      {LINE_END_KEEPER}
    </div>
  );
};
