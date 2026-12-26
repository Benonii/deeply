import type { Infer } from 'convex/values';
import type { z } from 'zod';

import type { Doc, Id } from '../_generated/dataModel';
import type { leftOutPageSchema, pageQuoteRequestSchema, pdfTextSchema } from './validators';
import type { pdfReading, sliceNotes } from './validators';

export type PDFText = z.infer<typeof pdfTextSchema>;

export type PDFPageText = PDFText['pages'][number];

export type PageQuoteRequest = z.infer<typeof pageQuoteRequestSchema>;

export type LeftOutPage = z.infer<typeof leftOutPageSchema>;

export type PDFSlice = Doc<'pdfFiles'>['slices'][number];

export interface PageWord {
  word: string;
  start: number;
  end: number;
}

export interface PDFFigure {
  label: string;
  description: string;
}

export interface PageTranscript {
  text: string;
  figures: PDFFigure[];
}

export interface TranscriptProblems {
  droppedPassages: string[];
  inventedPassages: string[];
  inventedNumbers: string[];
}

export interface PDFPageReading extends PageTranscript {
  pageNumber: number;
  printedLabel: string | null;
  ownText: string;
  isChecked: boolean;
}

export interface CheckedPage {
  page: PDFPageText;
  position: number;
  isReadable: boolean;
  transcript: PageTranscript | null;
  problems: TranscriptProblems | null;
}

export type TranscribePages = (prompt: string) => Promise<string>;

export type PDFReading = Infer<typeof pdfReading>;

export type SliceNotes = Infer<typeof sliceNotes>;

export interface SliceReading extends SliceNotes {
  pages: PDFPageReading[];
}

export interface SliceWork extends PDFSliceUpload {
  textStorageId: Id<'_storage'>;
}

export interface PDFContext {
  title: string;
  goal: string | null;
  filename: string;
  pages: PDFPageReading[];
}

export interface FoundQuote {
  pageNumber: number;
  isChecked: boolean;
}

export interface PDFSliceUpload {
  storageId: Id<'_storage'>;
  firstPage: number;
  lastPage: number;
}

export interface PDFUpload {
  title: string;
  goal: string;
  filename: string;
  textStorageId: Id<'_storage'>;
  slices: PDFSliceUpload[];
}

export type StartPDFCourseOutcome =
  | { kind: 'started'; chatId: string; slug: string }
  | { kind: 'signedOut' }
  | { kind: 'outOfCredits'; needed: number }
  | { kind: 'rateLimited'; retryAfterMs: number }
  | { kind: 'rejected'; problem: string };

export interface PDFPageSource {
  sliceURL: string;
  pageNumber: number;
  positionInSlice: number;
  firstPage: number;
  lastPage: number;
  filename: string;
}
