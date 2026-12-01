import { AuiIf, ComposerPrimitive } from '@assistant-ui/react';

import { ComposerQuoteChip } from './ComposerQuoteChip';
import { isQuoteAttachment } from './chatQuotes';

import type { Attachment } from '@assistant-ui/react';

const renderQuote = ({ attachment }: { attachment: Attachment }) =>
  isQuoteAttachment(attachment) ? <ComposerQuoteChip /> : null;

export const ComposerQuotes = () => (
  <AuiIf condition={(state) => state.composer.attachments.some(isQuoteAttachment)}>
    <div className="chat-composer-quotes">
      <ComposerPrimitive.Attachments>{renderQuote}</ComposerPrimitive.Attachments>
    </div>
  </AuiIf>
);
