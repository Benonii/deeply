import { internal } from '../_generated/api';
import { GenerationError } from '../generate/llm';
import { readStoredBlob } from './files';
import { listPlanPageProblems, listModulePageProblems } from './pageUse';
import { listCitationIDs, listQuoteProblems, removeUnknownCitations, resolvePageQuotes } from './pageQuotes';

import type { ActionCtx } from '../_generated/server';
import type { Id } from '../_generated/dataModel';
import type { ModuleOutput, PlanOutput } from '../generate/shapes';
import type { ModulePack } from '../lib/courseSchema';
import type { PageQuoteRequest, PDFContext, PDFPageReading } from './types';

const NOTHING_TO_TEACH = 'These pages have too little readable text to build a course from.';

const MINIMUM_TEXT_LENGTH = 500;

async function readStoredJSON<Content>(context: ActionCtx, storageId: Id<'_storage'>): Promise<Content> {
  return JSON.parse(await (await readStoredBlob(context, storageId)).text()) as Content;
}

export async function gatherPDFContext(context: ActionCtx, courseId: Id<'courses'>): Promise<PDFContext> {
  const file = await context.runQuery(internal.pdf.rows.getForCourse, { courseId });
  const readingIDs = file?.slices.map(({ readingStorageId }) => readingStorageId) ?? [];
  const isRead = readingIDs.every((readingID) => readingID !== undefined);
  if (!file || !isRead) throw new Error('The pages of this PDF have not all been read.');
  const readings = await Promise.all(
    readingIDs.map((readingID) => readStoredJSON<PDFPageReading[]>(context, readingID))
  );
  const pages = readings.flat();
  if (pages.reduce((sum, { text }) => sum + text.length, 0) < MINIMUM_TEXT_LENGTH)
    throw new GenerationError(NOTHING_TO_TEACH);
  return { title: file.title, goal: file.goal ?? null, filename: file.filename, pages };
}

export async function loadPDFContext(
  context: ActionCtx,
  course: { kind: string; context?: Id<'_storage'> }
): Promise<PDFContext | null> {
  if (course.kind !== 'pdf' || !course.context) return null;
  return readStoredJSON<PDFContext>(context, course.context);
}

export function selectPages(pdf: PDFContext, pageNumbers: number[]): PDFPageReading[] {
  return pdf.pages.filter(({ pageNumber }) => pageNumbers.includes(pageNumber));
}

export function lintPDFPlan(plan: PlanOutput, pdf: PDFContext): string[] {
  return listPlanPageProblems(plan.modules, plan.leftOutPages ?? [], pdf.pages);
}

export function listUnusedPages(written: ModuleOutput, pages: PDFPageReading[]): string[] {
  const quotedPages = Object.values(resolvePageQuotes(written.quotes ?? [], pages)).map(({ page }) => page);
  return listModulePageProblems(written, quotedPages, written.leftOutPages ?? [], pages);
}

export function lintPDFModule(written: ModuleOutput, pages: PDFPageReading[], isLastAttempt: boolean): string[] {
  if (isLastAttempt) return [];
  return [...listQuoteProblems(written, written.quotes ?? [], pages), ...listUnusedPages(written, pages)];
}

export function attachPageQuotes(
  pack: ModulePack,
  requests: PageQuoteRequest[],
  pages: PDFPageReading[]
): { pack: ModulePack; lostQuotes: string[] } {
  const pageQuotes = resolvePageQuotes(requests, pages);
  const foundIDs = new Set(Object.keys(pageQuotes));
  const lostQuotes = [...listCitationIDs(pack)].filter((id) => !foundIDs.has(id));
  return { pack: { ...removeUnknownCitations(pack, foundIDs), pageQuotes }, lostQuotes };
}
