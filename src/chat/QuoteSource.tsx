import { readQuoteSourceLabel } from './chatQuotes';

import type { ChatQuoteData } from '../../convex/lib/types';

interface QuoteSourceProps {
  quote: ChatQuoteData;
}

export const QuoteSource = ({ quote }: QuoteSourceProps) => (
  <span className="chat-quote-source">{readQuoteSourceLabel(quote)}</span>
);
