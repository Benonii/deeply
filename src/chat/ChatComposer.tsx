import { useEffect } from 'react';
import { AuiIf, ComposerPrimitive, useAui } from '@assistant-ui/react';

import { useSpending } from '../account/billingHooks';
import { useMediaQuery } from '../lib/hooks';
import { ChatComposerContext } from './ChatComposerContext';
import { ComposerImageButton } from './ComposerImageButton';
import { ComposerImageChip } from './ComposerImageChip';
import { ComposerImageNote } from './ComposerImageNote';
import { ComposerLiveText } from './ComposerLiveText';
import { ComposerQuotes } from './ComposerQuotes';
import { ComposerSpendNote } from './ComposerSpendNote';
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

import type { FormEvent, MouseEvent } from 'react';
import type { Attachment } from '@assistant-ui/react';

export const PLACEHOLDER = 'Ask for a course on anything…';

const COURSE_PLACEHOLDER = 'Ask about the course…';

const ANSWER_PLACEHOLDER = 'Explain it in your own words…';

const SHORT_PLACEHOLDER = 'Ask for a course…';

const SHORT_ANSWER_PLACEHOLDER = 'Explain it back…';

const NARROW_INPUT_WIDTH = 240;

const renderChip = ({ attachment }: { attachment: Attachment }) =>
  isImageAttachment(attachment) ? <ComposerImageChip /> : null;

function keepInputFocus(event: MouseEvent<HTMLFormElement>) {
  if (event.target instanceof Element && event.target.closest('button')) event.preventDefault();
}

function closeKeyboard() {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

export const ChatComposer = () => {
  const spending = useSpending();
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

  const answerPlaceholder = isNarrow ? SHORT_ANSWER_PLACEHOLDER : ANSWER_PLACEHOLDER;
  const askPlaceholder = isNarrow ? SHORT_PLACEHOLDER : PLACEHOLDER;
  const placeholder = explainBack.prompt ? answerPlaceholder : reading ? COURSE_PLACEHOLDER : askPlaceholder;
  const isSpendBlocked = spending?.decision.kind === 'allowance_used';
  const blockSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (isSpendBlocked) event.preventDefault();
  };
  return (
    <>
      <ChatComposerContext reading={reading} explainBack={explainBack.prompt} onSkipExplainBack={explainBack.dismiss} />
      <ComposerPrimitive.Root className="chat-composer" onSubmit={blockSubmit} onMouseDown={keepInputFocus}>
        <div className="chat-composer-box">
          <p className="chat-drop-label" aria-hidden>
            Drop images to add them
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
              submitMode="ctrlEnter"
              onKeyDown={sendOnSecondEnter}
              placeholder={placeholder}
            />
          </div>
          <AuiIf condition={(state) => !state.thread.isRunning}>
            <ComposerPrimitive.Send
              className="btn primary chat-send"
              disabled={hasFailedImage || isSpendBlocked}
              aria-label="Send"
              title="Send"
              onClick={hasFinePointer ? undefined : closeKeyboard}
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
          <ComposerImageButton />
          <ComposerVoiceButton phase={voice.phase} onToggle={voice.toggle} />
        </div>
      </ComposerPrimitive.Root>
      <ComposerSpendNote spending={spending} />
      <ComposerImageNote />
      <ComposerVoiceNote note={voice.note} onRetry={voice.retry} />
    </>
  );
};
