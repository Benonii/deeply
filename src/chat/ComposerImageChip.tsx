import { AttachmentPrimitive, useAui, useAuiState } from '@assistant-ui/react';

import { readPreviewURL } from './chatImages';
import { PaneIcon } from './PaneIcon';

import type { CSSProperties } from 'react';
import type { Attachment } from '@assistant-ui/react';

function readProgress(attachment: Attachment): number | null {
  return attachment.status.type === 'running' ? attachment.status.progress : null;
}

export const ComposerImageChip = () => {
  const aui = useAui();
  const attachment = useAuiState((state) => state.attachment);
  const previewURL = readPreviewURL(attachment);
  const progress = readProgress(attachment);
  const isFailed = attachment.status.type === 'incomplete';
  const retry = async () => {
    const { file } = attachment;
    await aui.attachment.remove();
    if (file) await aui.composer.addAttachment(file);
  };
  return (
    <AttachmentPrimitive.Root
      className={`chat-attachment${progress === null ? '' : ' is-uploading'}${isFailed ? ' is-failed' : ''}`}
      title={attachment.name}
    >
      {previewURL && <img className="chat-attachment-image" src={previewURL} alt="" />}
      {progress !== null && (
        <span
          className="chat-attachment-ring"
          role="progressbar"
          aria-label={`Uploading ${attachment.name}`}
          aria-valuenow={Math.round(progress * 100)}
          style={{ '--attachment-progress': progress } as CSSProperties}
        />
      )}
      {isFailed && (
        <button type="button" className="chat-attachment-retry" onClick={retry} aria-label={`Retry ${attachment.name}`}>
          Retry
        </button>
      )}
      <AttachmentPrimitive.Remove className="chat-attachment-remove" aria-label={`Remove ${attachment.name}`}>
        <PaneIcon name="close" />
      </AttachmentPrimitive.Remove>
    </AttachmentPrimitive.Root>
  );
};
