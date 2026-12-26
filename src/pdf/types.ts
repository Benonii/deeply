import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { TextItem } from 'pdfjs-dist/types/src/display/api';

import type { PDFText, PDFUpload } from '../../convex/pdf/types';

export type TextRun = Pick<TextItem, 'str' | 'transform' | 'width' | 'height' | 'hasEOL'>;

export interface RunPart {
  runIndex: number;
  startShare: number;
  endShare: number;
}

export type PagePoint = [number, number];

export interface PageMark {
  left: number;
  top: number;
  width: number;
  height: number;
}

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

export type SentPages = Pick<PDFUpload, 'textStorageId' | 'slices'>;

export interface PDFSending {
  signal: AbortSignal;
  onProgress: (fraction: number) => void;
}

export interface PDFCourseChoice {
  title: string;
  goal: string;
  range: PageRange;
}

export type PDFCourseProgress = { kind: 'preparing' } | { kind: 'uploading'; fraction: number };

export type PDFCourseProblem = { kind: 'message'; message: string } | { kind: 'outOfCredits'; needed: number };

export type SliceOpening =
  | { kind: 'opened'; sliceURL: string; document: PDFDocumentProxy }
  | { kind: 'failed'; sliceURL: string };

export type DrawnPage = { kind: 'loading' } | { kind: 'failed' } | { kind: 'drawn'; marks: PageMark[] };

export interface PageDrawing {
  positionInSlice: number;
  canvas: HTMLCanvasElement;
  quote: string | null;
  signal: AbortSignal;
}
