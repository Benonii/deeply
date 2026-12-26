import { pdfTextSchema } from './validators';

import type { ActionCtx, MutationCtx, QueryCtx } from '../_generated/server';
import type { Doc, Id } from '../_generated/dataModel';
import type { PDFText } from './types';

export async function readStoredBlob(context: ActionCtx, storageId: Id<'_storage'>): Promise<Blob> {
  const blob = await context.storage.get(storageId);
  if (!blob) throw new Error('A stored file of this course is missing.');
  return blob;
}

export async function readStoredText(context: ActionCtx, storageId: Id<'_storage'>): Promise<PDFText> {
  return pdfTextSchema.parse(JSON.parse(await (await readStoredBlob(context, storageId)).text()));
}

export function storeJSON(context: ActionCtx, content: unknown): Promise<Id<'_storage'>> {
  return context.storage.store(new Blob([JSON.stringify(content)], { type: 'application/json' }));
}

export function findCoursePDF(context: QueryCtx, courseId: Id<'courses'>): Promise<Doc<'pdfFiles'> | null> {
  return context.db
    .query('pdfFiles')
    .withIndex('by_course', (indexRange) => indexRange.eq('courseId', courseId))
    .unique();
}

export async function deleteCoursePDF(context: MutationCtx, courseId: Id<'courses'>): Promise<void> {
  const file = await findCoursePDF(context, courseId);
  if (!file) return;
  const readingIDs = file.slices.flatMap(({ readingStorageId }) => (readingStorageId ? [readingStorageId] : []));
  const storageIDs = [file.textStorageId, ...file.slices.map(({ storageId }) => storageId), ...readingIDs];
  for (const storageId of storageIDs) await context.storage.delete(storageId);
  await context.db.delete(file._id);
}
