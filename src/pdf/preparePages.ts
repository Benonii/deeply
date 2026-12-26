import { PDF_SLICE_MAX_BYTES, PDF_SLICE_PAGE_LIMIT, PDF_TOTAL_MAX_BYTES } from '../../convex/pdf/limits';
import { readTextRuns } from './openPDF';
import { halvePageRange, splitPageRange } from './pageRanges';
import { buildPageLines } from './pageText';

import type { PDFDocumentProxy } from 'pdfjs-dist';

import type { PDFPageText } from '../../convex/pdf/types';
import type { OpenedPDF, PageRange, PDFSliceFile, PreparedPages } from './types';

const MEGABYTE = 1024 * 1024;

const PAGE_TOO_LARGE = `is too large to send. The limit is ${PDF_SLICE_MAX_BYTES / MEGABYTE} MB for one page.`;

class PageTooLargeError extends Error {}

async function readPage(pdf: OpenedPDF, pageNumber: number): Promise<PDFPageText> {
  const page = await pdf.document.getPage(pageNumber);
  const lines = buildPageLines(await readTextRuns(page));
  page.cleanup();
  return { pageNumber, printedLabel: pdf.printedLabels?.[pageNumber - 1] ?? null, lines };
}

async function readPages(pdf: OpenedPDF, { firstPage, lastPage }: PageRange): Promise<PDFPageText[]> {
  const pages: PDFPageText[] = [];
  for (let pageNumber = firstPage; pageNumber <= lastPage; pageNumber++) pages.push(await readPage(pdf, pageNumber));
  return pages;
}

async function cutSlice(document: PDFDocumentProxy, range: PageRange): Promise<PDFSliceFile[]> {
  const cut = await document.extractPages([
    { document: null, includePages: [[range.firstPage - 1, range.lastPage - 1]] }
  ]);
  const bytes = new Uint8Array(cut);
  if (bytes.byteLength <= PDF_SLICE_MAX_BYTES) return [{ ...range, bytes }];
  if (range.firstPage === range.lastPage) throw new PageTooLargeError(`Page ${range.firstPage} ${PAGE_TOO_LARGE}`);
  return cutSlices(document, halvePageRange(range));
}

async function cutSlices(document: PDFDocumentProxy, ranges: PageRange[]): Promise<PDFSliceFile[]> {
  const slices: PDFSliceFile[] = [];
  for (const range of ranges) slices.push(...(await cutSlice(document, range)));
  return slices;
}

function readTotalSizeProblem(slices: PDFSliceFile[]): string | null {
  const totalBytes = slices.reduce((sum, slice) => sum + slice.bytes.byteLength, 0);
  if (totalBytes <= PDF_TOTAL_MAX_BYTES) return null;
  const limit = PDF_TOTAL_MAX_BYTES / MEGABYTE;
  return `These pages are ${Math.ceil(totalBytes / MEGABYTE)} MB. The limit is ${limit} MB, so choose fewer pages.`;
}

export async function preparePages(pdf: OpenedPDF, range: PageRange): Promise<PreparedPages> {
  try {
    const pages = await readPages(pdf, range);
    const slices = await cutSlices(pdf.document, splitPageRange(range, PDF_SLICE_PAGE_LIMIT));
    const problem = readTotalSizeProblem(slices);
    return problem ? { kind: 'refused', problem } : { kind: 'prepared', text: { pages }, slices };
  } catch (error) {
    if (error instanceof PageTooLargeError) return { kind: 'refused', problem: error.message };
    throw error;
  }
}
