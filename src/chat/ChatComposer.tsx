import { useEffect } from 'react';
import { AuiIf, ComposerPrimitive, useAui } from '@assistant-ui/react';
import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { readMessageCapMessage } from '../../convex/lib/chat';
import { useMediaQuery } from '../lib/hooks';
import { ChatComposerContext } from './ChatComposerContext';
import { ComposerAttachMenu } from './ComposerAttachMenu';
import { ComposerImageChip } from './ComposerImageChip';
import { ComposerImageNote } from './ComposerImageNote';
import { ComposerLiveText } from './ComposerLiveText';
import { ComposerQuotes } from './ComposerQuotes';
import { isImageAttachment } from './chatQuotes';
import { ComposerVoiceButton } from './ComposerVoiceButton';
import { ComposerVoiceNote } from './ComposerVoiceNote';
import { ComposerVoiceStatus } from './ComposerVoiceStatus';
import { useActiveChatId, useSendOnSecondEnter } from './chatHooks';
import { useExplainBackAnswer } from './explainBackAnswer';
import { useHasFailedImage } from './imageHooks';
import { takePendingQuestion } from './pendingQuestion';
import { FINE_POINTER_MEDIA_QUERY } from './layout';
import { takeSignedOutDraft } from './signedOutDraft';
import { PaneIcon } from './PaneIcon';
import { usePaneReading } from './turnStore';
import { useIsContainerNarrower } from './useContainerWidth';
import { useVoiceDictation } from './voiceHooks';

import type { ClipboardEvent } from 'react';
import type { Attachment } from '@assistant-ui/react';
import type { ChatMessageAllowance } from '../../convex/lib/types';

export const PLACEHOLDER = 'Ask for a course on anything…';

const COURSE_PLACEHOLDER = 'Ask about the course…';

const ANSWER_PLACEHOLDER = 'Explain it in your own words…';

const SHORT_PLACEHOLDER = 'Ask for a course…';

const SHORT_ANSWER_PLACEHOLDER = 'Explain it back…';

const NARROW_INPUT_WIDTH = 240;

const renderChip = ({ attachment }: { attachment: Attachment }) =>
  isImageAttachment(attachment) ? <ComposerImageChip /> : null;

interface ChatComposerProps {
  onChoosePDF: (file: File) => void;
  onPaste: (event: ClipboardEvent) => void;
}

export const ChatComposer = ({ onChoosePDF, onPaste }: ChatComposerProps) => {
  const allowance = useQuery(anyApi.chat.allowance.mine, {}) as ChatMessageAllowance | undefined;
  const activeChatId = useActiveChatId();
  const reading = usePaneReading(activeChatId);
  const explainBack = useExplainBackAnswer();
  const hasFailedImage = useHasFailedImage();
  const sendOnSecondEnter = useSendOnSecondEnter();
  const hasFinePointer = useMediaQuery(FINE_POINTER_MEDIA_QUERY);
  const { containerReference: inputReference, isNarrow } =
    useIsContainerNarrower<HTMLTextAreaElement>(NARROW_INPUT_WIDTH);
  const voice = useVoiceDictation(inputReference);
  const aui = useAui();

  useEffect(() => {
    const draftText = takeSignedOutDraft();
    const composer = aui.thread().composer();
    if (draftText && !composer.getState().text) composer.setText(draftText);
  }, [aui]);

  useEffect(() => {
    if (activeChatId !== undefined) return;
    const question = takePendingQuestion();
    if (question) aui.thread().append({ role: 'user', content: [{ type: 'text', text: question }] });
  }, [aui, activeChatId]);

  if (allowance && !allowance.isAllowed) {
    return <p className="chat-capped">{readMessageCapMessage(allowance.retryAfterMs)}</p>;
  }

  const answerPlaceholder = isNarrow ? SHORT_ANSWER_PLACEHOLDER : ANSWER_PLACEHOLDER;
  const askPlaceholder = isNarrow ? SHORT_PLACEHOLDER : PLACEHOLDER;
  const placeholder = explainBack.prompt ? answerPlaceholder : reading ? COURSE_PLACEHOLDER : askPlaceholder;
  return (
    <>
      <ChatComposerContext reading={reading} explainBack={explainBack.prompt} onSkipExplainBack={explainBack.dismiss} />
      <ComposerPrimitive.Root className="chat-composer">
        <div className="chat-composer-box">
          <p className="chat-drop-label" aria-hidden>
            Drop images to add them, or a PDF to build a course
          </p>
          <ComposerQuotes />
          <AuiIf condition={(state) => state.composer.attachments.some(isImageAttachment)}>
            <div className="chat-attachments">
              <ComposerPrimitive.Attachments>{renderChip}</ComposerPrimitive.Attachments>
            </div>
          </AuiIf>
          {voice.phase !== 'idle' && voice.phase !== 'starting' && (
            <ComposerVoiceStatus
              phase={voice.phase}
              startedAt={voice.startedAt}
              levelReference={voice.levelReference}
              onCancel={voice.cancel}
            />
          )}
          <div className="chat-input-field">
            {voice.pendingRange && (
              <ComposerLiveText pendingRange={voice.pendingRange} inputReference={inputReference} />
            )}
            <ComposerPrimitive.Input
              ref={inputReference}
              className="chat-input"
              data-live={voice.pendingRange ? '' : undefined}
              rows={1}
              maxRows={8}
              autoFocus={hasFinePointer}
              addAttachmentOnPaste
              onPaste={onPaste}
              submitMode="ctrlEnter"
              onKeyDown={sendOnSecondEnter}
              placeholder={placeholder}
            />
          </div>
          <AuiIf condition={(state) => !state.thread.isRunning}>
            <ComposerPrimitive.Send
              className="btn primary chat-send"
              disabled={hasFailedImage}
              aria-label="Send"
              title="Send"
            >
              <PaneIcon name="send" />
            </ComposerPrimitive.Send>
          </AuiIf>
          <AuiIf condition={(state) => state.thread.isRunning}>
            <ComposerPrimitive.Cancel className="btn ghost chat-send" aria-label="Stop" title="Stop">
              <PaneIcon name="stop" />
            </ComposerPrimitive.Cancel>
          </AuiIf>
        </div>
        <div className="chat-composer-tools">
          <ComposerAttachMenu onChoosePDF={onChoosePDF} />
          <ComposerVoiceButton phase={voice.phase} onToggle={voice.toggle} />
        </div>
      </ComposerPrimitive.Root>
      <ComposerImageNote />
      <ComposerVoiceNote note={voice.note} onRetry={voice.retry} />
    </>
  );
};
