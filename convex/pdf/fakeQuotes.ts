import { listWords } from './words';

import type { PageQuoteRequest, PDFPageReading } from './types';

const FAKE_QUOTE_WORDS = 6;

export function buildFakePageQuotes(pages: PDFPageReading[]): PageQuoteRequest[] {
  return pages.flatMap(({ pageNumber, text }) => {
    const quote = text.split('\n').find((line) => listWords(line).length >= FAKE_QUOTE_WORDS);
    return quote ? [{ id: `page-${pageNumber}`, page: pageNumber, quote }] : [];
  });
}
