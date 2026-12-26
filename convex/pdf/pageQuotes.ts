import { CITATION_MARK } from '../lib/lessonMarks';
import { compactText, listWords } from './words';

import type { ModulePack, PageQuote } from '../lib/courseSchema';
import type { FoundQuote, PageQuoteRequest, PDFPageReading } from './types';

const SPACED_CITATION_MARK = new RegExp(` ?${CITATION_MARK.source}`, 'g');

const QUOTE_MINIMUM_WORDS = 3;

const QUOTE_MAXIMUM_WORDS = 40;

function matchQuote(page: PDFPageReading, compactQuote: string): FoundQuote | null {
  const isInOwnText = compactText(page.ownText).includes(compactQuote);
  if (!isInOwnText && !compactText(page.text).includes(compactQuote)) return null;
  return { pageNumber: page.pageNumber, isChecked: page.isChecked };
}

export function findQuote(request: PageQuoteRequest, pages: PDFPageReading[]): FoundQuote | null {
  const compactQuote = compactText(request.quote);
  if (compactQuote.length === 0) return null;
  const matches = pages.map((page) => matchQuote(page, compactQuote)).filter((match) => match !== null);
  const isOnNamedPage = matches.find((match) => match.pageNumber === request.page);
  if (isOnNamedPage) return isOnNamedPage;
  return matches.length === 1 ? matches[0] : null;
}

export function listCitationIDs(pack: Pick<ModulePack, 'sections' | 'quiz'>): Set<string> {
  const text = JSON.stringify([pack.sections, pack.quiz]);
  return new Set([...text.matchAll(CITATION_MARK)].map(([, id]) => id));
}

function readQuoteProblem(request: PageQuoteRequest, pages: PDFPageReading[]): string | null {
  const wordCount = listWords(request.quote).length;
  if (wordCount < QUOTE_MINIMUM_WORDS) return `quotes "${request.id}" is too short to look up. Quote a longer phrase.`;
  if (wordCount > QUOTE_MAXIMUM_WORDS) return `quotes "${request.id}" is too long. Quote at most 30 words.`;
  if (findQuote(request, pages)) return null;
  return `quotes "${request.id}" is not on page ${request.page}: "${request.quote}". Copy words that stand in a row on that page, or remove the claim.`;
}

export function listQuoteProblems(
  pack: Pick<ModulePack, 'sections' | 'quiz'>,
  requests: PageQuoteRequest[],
  pages: PDFPageReading[]
): string[] {
  const citedIDs = listCitationIDs(pack);
  const quotedIDs = new Set(requests.map(({ id }) => id));
  const missing = [...citedIDs].filter((id) => !quotedIDs.has(id));
  const unused = [...quotedIDs].filter((id) => !citedIDs.has(id));
  return [
    ...missing.map((id) => `[^${id}] has no entry in "quotes".`),
    ...unused.map((id) => `quotes "${id}" is never used. Put [^${id}] after the claim it supports.`),
    ...requests.map((request) => readQuoteProblem(request, pages)).filter((problem) => problem !== null)
  ];
}

export function resolvePageQuotes(requests: PageQuoteRequest[], pages: PDFPageReading[]): Record<string, PageQuote> {
  return Object.fromEntries(
    requests.flatMap((request) => {
      const found = findQuote(request, pages);
      return found ? [[request.id, { page: found.pageNumber, quote: request.quote, isChecked: found.isChecked }]] : [];
    })
  );
}

export function writePageNumbers<Content>(content: Content, pageQuotes: ModulePack['pageQuotes']): Content {
  if (!pageQuotes) return content;
  const text = JSON.stringify(content);
  return JSON.parse(
    text.replace(SPACED_CITATION_MARK, (_, id: string) => (pageQuotes[id] ? ` (p. ${pageQuotes[id].page})` : ''))
  ) as Content;
}

export function removeUnknownCitations<Content>(content: Content, knownIDs: ReadonlySet<string>): Content {
  const text = JSON.stringify(content);
  return JSON.parse(
    text.replace(SPACED_CITATION_MARK, (mark, id: string) => (knownIDs.has(id) ? mark : ''))
  ) as Content;
}
