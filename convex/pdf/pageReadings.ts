import { hasReadableText } from './limits';
import { readWholePrompt, rereadPagePrompt } from './readerPrompt';
import { checkTranscript, hasTranscriptProblems } from './transcriptCheck';
import { readTranscripts, writeFigureLine } from './transcripts';
import { joinPageLines } from './words';

import type { CheckedPage, PageTranscript, PDFPageReading, PDFPageText } from './types';
import type { SliceReading, TranscribePages } from './types';

const UNREADABLE_PAGE: PageTranscript = { text: '[unreadable page]', figures: [] };

function checkPage(page: PDFPageText, position: number, transcript: PageTranscript | null): CheckedPage {
  const isReadable = hasReadableText(page.lines.join('\n'));
  const problems = transcript && isReadable ? checkTranscript(page.lines, transcript.text) : null;
  return { page, position, isReadable, transcript, problems };
}

function isSettled({ transcript, problems }: CheckedPage): boolean {
  if (!transcript?.text) return false;
  return problems === null || !hasTranscriptProblems(problems);
}

async function rereadPage(checked: CheckedPage, transcribe: TranscribePages): Promise<CheckedPage> {
  const { page, position, problems, transcript } = checked;
  const secondCopy = await transcribe(rereadPagePrompt(position, problems));
  const secondTranscript = readTranscripts(secondCopy).get(position) ?? null;
  return secondTranscript ? checkPage(page, position, secondTranscript) : { ...checked, transcript };
}

function fallBackToOwnText(ownText: string, transcript: PageTranscript | null): PageTranscript {
  const figures = transcript?.figures ?? [];
  return { text: [ownText, ...figures.map(writeFigureLine)].join('\n'), figures };
}

function buildReading(checked: CheckedPage): PDFPageReading {
  const { page, isReadable, transcript } = checked;
  const ownText = joinPageLines(page.lines);
  const canUseTranscript = isSettled(checked) || !isReadable;
  const { text, figures } = canUseTranscript ? (transcript ?? UNREADABLE_PAGE) : fallBackToOwnText(ownText, transcript);
  return {
    pageNumber: page.pageNumber,
    printedLabel: page.printedLabel,
    text,
    figures,
    ownText: isReadable ? ownText : '',
    isChecked: isReadable
  };
}

const listPageNumbers = (pages: CheckedPage[]) => pages.map(({ page }) => page.pageNumber);

export async function readSlicePages(pages: PDFPageText[], transcribe: TranscribePages): Promise<SliceReading> {
  const transcripts = readTranscripts(await transcribe(readWholePrompt(pages.length)));
  const firstPass = pages.map((page, index) => checkPage(page, index + 1, transcripts.get(index + 1) ?? null));
  const settled = await Promise.all(
    firstPass.map((checked) => (isSettled(checked) ? checked : rereadPage(checked, transcribe)))
  );
  const unsettled = settled.filter((checked) => !isSettled(checked));
  return {
    pages: settled.map(buildReading),
    rereadPages: listPageNumbers(firstPass.filter((checked) => !isSettled(checked))),
    ownTextPages: listPageNumbers(unsettled.filter(({ isReadable }) => isReadable)),
    unreadablePages: listPageNumbers(unsettled.filter(({ isReadable }) => !isReadable)),
    scannedPages: listPageNumbers(settled.filter(({ isReadable }) => !isReadable))
  };
}
