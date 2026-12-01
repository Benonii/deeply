import { QuoteSource } from './QuoteSource';

import type { DataMessagePartProps } from '@assistant-ui/react';
import type { ChatQuoteData } from '../../convex/lib/types';

export const SentQuote = ({ data }: DataMessagePartProps<Partial<ChatQuoteData>>) => {
  if (!data.text) return null;
  const isCode = data.origin === 'code';
  return (
    <figure className="chat-sent-quote">
      {data.origin && <QuoteSource quote={{ ...data, text: data.text, note: data.note ?? '', origin: data.origin }} />}
      <blockquote className={`chat-quote${isCode ? ' is-code' : ''}`}>{data.text}</blockquote>
      {data.note && <figcaption className="chat-sent-quote-note">{data.note}</figcaption>}
    </figure>
  );
};
