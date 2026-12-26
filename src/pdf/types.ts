import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { TextItem } from 'pdfjs-dist/types/src/display/api';

import type { PDFText } from '../../convex/pdf/types';

export type TextRun = Pick<TextItem, 'str' | 'transform' | 'height' | 'hasEOL'>;

export interface PageRange {
  firstPage: number;
  lastPage: number;
}

export interface PDFChapter extends PageRange {
  title: string;
}

export interface OutlineEntry {
  title: string;
  pageNumber: number;
  startsAtTop: boolean;
}

export interface OpenedPDF {
  document: PDFDocumentProxy;
  filename: string;
  title: string;
  pageCount: number;
  chapters: PDFChapter[];
  printedLabels: string[] | null;
}

export type PDFOpening = { kind: 'opened'; pdf: OpenedPDF } | { kind: 'refused'; problem: string };

export interface PDFSliceFile extends PageRange {
  bytes: Uint8Array<ArrayBuffer>;
}

export type PreparedPages =
  | { kind: 'prepared'; text: PDFText; slices: PDFSliceFile[] }
  | { kind: 'refused'; problem: string };
