import { useAui, useAuiState } from '@assistant-ui/react';
import { Check, Copy } from 'lucide-react';
import { useEffect } from 'react';

import { stripLessonMarks } from '../../convex/lib/lessonMarks';
import { copyText } from '../engine/kit';
import { stripCitationMarkers } from './citationMarkers';

const COPIED_MILLISECONDS = 3000;

export const CopyReplyButton = () => {
  const aui = useAui();
  const isCopied = useAuiState((state) => state.message.isCopied);
  const hasText = useAuiState((state) => state.message.parts.some((part) => part.type === 'text' && part.text !== ''));

  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => aui.message.setIsCopied(false), COPIED_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [aui, isCopied]);

  const copyReply = async () => {
    await copyText(stripLessonMarks(stripCitationMarkers(aui.message.getCopyText())));
    aui.message.setIsCopied(true);
  };

  return (
    <button
      type="button"
      className="chat-action"
      aria-label="Copy reply"
      title="Copy reply"
      disabled={!hasText}
      data-copied={isCopied || undefined}
      onClick={copyReply}
    >
      <Copy className="chat-action-copy" size={14} aria-hidden />
      <Check className="chat-action-copied" size={14} aria-hidden />
    </button>
  );
};
