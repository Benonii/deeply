import { buildChapters } from './chapters';
import { findLargestText } from './pageText';
import { openPDFBytes } from './pdfLibrary';

import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';

import type { OpenedPDF, OutlineEntry, PDFChapter, PDFOpening, TextRun } from './types';

const LOCKED_PROBLEM = 'This PDF needs a password. Save a copy without the password and choose that one.';

const DAMAGED_PROBLEM = 'This file could not be opened as a PDF. It may be damaged, or not a PDF at all.';

const FILE_MAX_BYTES = 200 * 1024 * 1024;

const TOO_LARGE_PROBLEM = 'This PDF is over 200 MB, which is too large to open here.';

const TOP_OF_PAGE_SHARE = 0.75;

type PDFOutline = Awaited<ReturnType<PDFDocumentProxy['getOutline']>>;

type Bookmark = PDFOutline[number];

export async function readTextRuns(page: PDFPageProxy): Promise<TextRun[]> {
  const { items } = await page.getTextContent();
  return items.filter((run) => 'str' in run);
}

function isAtTopOfPage(destination: unknown[], page: PDFPageProxy): boolean {
  const top = destination[3];
  const [, bottomEdge, , topEdge] = page.view;
  if (typeof top !== 'number') return true;
  return (top - bottomEdge) / (topEdge - bottomEdge) >= TOP_OF_PAGE_SHARE;
}

async function readOutlineEntry(document: PDFDocumentProxy, bookmark: Bookmark): Promise<OutlineEntry | null> {
  try {
    const destination =
      typeof bookmark.dest === 'string' ? await document.getDestination(bookmark.dest) : bookmark.dest;
    if (!destination?.[0]) return null;
    const pageNumber = (await document.getPageIndex(destination[0])) + 1;
    const startsAtTop = isAtTopOfPage(destination, await document.getPage(pageNumber));
    return { title: bookmark.title.trim(), pageNumber, startsAtTop };
  } catch {
    return null;
  }
}

async function readChapters(document: PDFDocumentProxy): Promise<PDFChapter[]> {
  const outline = (await document.getOutline()) ?? [];
  const entries = await Promise.all(outline.map((bookmark) => readOutlineEntry(document, bookmark)));
  const usable = entries.filter((entry) => entry !== null);
  return buildChapters(usable, document.numPages);
}

async function readPrintedLabels(document: PDFDocumentProxy): Promise<string[] | null> {
  const labels = await document.getPageLabels();
  const isSameAsCount = labels?.every((label, index) => label === String(index + 1)) ?? true;
  return isSameAsCount ? null : labels;
}

async function readTitle(document: PDFDocumentProxy, filename: string): Promise<string> {
  const largestText = findLargestText(await readTextRuns(await document.getPage(1)));
  return largestText.length > 0 ? largestText : filename.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ');
}

async function describePDF(document: PDFDocumentProxy, filename: string): Promise<OpenedPDF> {
  const [title, chapters, printedLabels] = await Promise.all([
    readTitle(document, filename),
    readChapters(document),
    readPrintedLabels(document)
  ]);
  return { document, filename, title, pageCount: document.numPages, chapters, printedLabels };
}

function readOpeningProblem(error: unknown): string {
  const isLocked = error instanceof Error && error.name === 'PasswordException';
  return isLocked ? LOCKED_PROBLEM : DAMAGED_PROBLEM;
}

export async function openPDF(file: File): Promise<PDFOpening> {
  if (file.size > FILE_MAX_BYTES) return { kind: 'refused', problem: TOO_LARGE_PROBLEM };
  try {
    const document = await openPDFBytes(new Uint8Array(await file.arrayBuffer()));
    return { kind: 'opened', pdf: await describePDF(document, file.name) };
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return { kind: 'refused', problem: readOpeningProblem(error) };
  }
}
