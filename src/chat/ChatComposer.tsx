import { AuiIf, ComposerPrimitive } from '@assistant-ui/react';
import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { readMessageCapMessage } from '../../convex/lib/chat';
import { ChatComposerContext } from './ChatComposerContext';
import { ComposerImageButton } from './ComposerImageButton';
import { ComposerImageChip } from './ComposerImageChip';
import { ComposerImageNote } from './ComposerImageNote';
import { useActiveChatId, useSendOnSecondEnter } from './chatHooks';
import { useExplainBackAnswer } from './explainBackAnswer';
import { useHasFailedImage } from './imageHooks';
import { usePaneReading } from './turnStore';

import type { ChatMessageAllowance } from '../../convex/lib/types';

const PLACEHOLDER = 'Ask for a course on anything…';

const COURSE_PLACEHOLDER = 'Ask about the course…';

const ANSWER_PLACEHOLDER = 'Explain it in your own words…';

const renderChip = () => <ComposerImageChip />;

export const ChatComposer = () => {
  const allowance = useQuery(anyApi.chat.allowance.mine, {}) as ChatMessageAllowance | undefined;
  const reading = usePaneReading(useActiveChatId());
  const explainBack = useExplainBackAnswer();
  const hasFailedImage = useHasFailedImage();
  const sendOnSecondEnter = useSendOnSecondEnter();

  if (allowance && !allowance.isAllowed) {
    return <p className="chat-capped">{readMessageCapMessage(allowance.retryAfterMs)}</p>;
  }

  const placeholder = explainBack.prompt ? ANSWER_PLACEHOLDER : reading ? COURSE_PLACEHOLDER : PLACEHOLDER;
  return (
    <>
      <ChatComposerContext reading={reading} explainBack={explainBack.prompt} onSkipExplainBack={explainBack.dismiss} />
      <ComposerPrimitive.Root className="chat-composer">
        <p className="chat-drop-label" aria-hidden>
          Drop images to add them
        </p>
        <ComposerPrimitive.Quote className="chat-composer-quote">
          <ComposerPrimitive.QuoteText className="chat-composer-quote-text" />
          <ComposerPrimitive.QuoteDismiss className="chat-composer-quote-dismiss" aria-label="Remove the quote">
            ×
          </ComposerPrimitive.QuoteDismiss>
        </ComposerPrimitive.Quote>
        <AuiIf condition={(state) => state.composer.attachments.length > 0}>
          <div className="chat-attachments">
            <ComposerPrimitive.Attachments>{renderChip}</ComposerPrimitive.Attachments>
          </div>
        </AuiIf>
        <ComposerImageButton />
        <ComposerPrimitive.Input
          className="chat-input"
          rows={1}
          maxRows={8}
          autoFocus
          addAttachmentOnPaste
          submitMode="ctrlEnter"
          onKeyDown={sendOnSecondEnter}
          placeholder={placeholder}
        />
        <AuiIf condition={(state) => !state.thread.isRunning}>
          <ComposerPrimitive.Send className="btn primary chat-send" disabled={hasFailedImage}>
            Send
          </ComposerPrimitive.Send>
        </AuiIf>
        <AuiIf condition={(state) => state.thread.isRunning}>
          <ComposerPrimitive.Cancel className="btn ghost chat-send">Stop</ComposerPrimitive.Cancel>
        </AuiIf>
      </ComposerPrimitive.Root>
      <ComposerImageNote />
    </>
  );
};
