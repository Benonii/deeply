import { AttachmentPrimitive, useAuiState } from '@assistant-ui/react';

import { readQuoteData } from './chatQuotes';
import { PaneIcon } from './PaneIcon';
import { QuoteSource } from './QuoteSource';

export const ComposerQuoteChip = () => {
  const quote = useAuiState((state) => readQuoteData(state.attachment));
  if (!quote) return null;
  return (
    <AttachmentPrimitive.Root className="chat-composer-quote">
      <span className="chat-quote-mark" aria-hidden>
        <PaneIcon name="quote" />
      </span>
      <span className="chat-composer-quote-body">
        <QuoteSource quote={quote} />
        <span className={`chat-composer-quote-text${quote.origin === 'code' ? ' is-code' : ''}`}>{quote.text}</span>
        {quote.note && <span className="chat-composer-quote-note">{quote.note}</span>}
      </span>
      <AttachmentPrimitive.Remove className="chat-composer-quote-dismiss" aria-label="Remove this quote">
        <PaneIcon name="close" />
      </AttachmentPrimitive.Remove>
    </AttachmentPrimitive.Root>
  );
};
