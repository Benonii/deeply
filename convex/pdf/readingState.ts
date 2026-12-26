import { v } from 'convex/values';

import { internal } from '../_generated/api';
import { internalMutation } from '../_generated/server';
import { failCourse, logEvent } from '../generate/state';
import { readProgress } from './progress';
import { sliceNotes } from './validators';

import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';
import type { PDFSlice, SliceNotes, SliceWork } from './types';

const MAX_SLICE_ATTEMPTS = 2;

const RETRY_DELAY_MILLISECONDS = 5_000;

const describeSlice = ({ firstPage, lastPage }: PDFSlice) =>
  firstPage === lastPage ? `page ${firstPage}` : `pages ${firstPage} to ${lastPage}`;

const NOTE_TEXTS: Record<keyof SliceNotes, string> = {
  rereadPages: 'Read again because the first copy did not match the file',
  ownTextPages: 'Used the text stored in the file instead of the copy',
  unreadablePages: 'Could not be read',
  scannedPages: 'No stored text to compare with, so quotes cannot be checked'
};

async function patchSlice(
  context: MutationCtx,
  file: Doc<'pdfFiles'>,
  sliceIndex: number,
  change: Partial<PDFSlice>
): Promise<PDFSlice[]> {
  const slices = file.slices.map((slice, index) => (index === sliceIndex ? { ...slice, ...change } : slice));
  await context.db.patch(file._id, { slices });
  return slices;
}

async function loadReadingCourse(context: MutationCtx, file: Doc<'pdfFiles'> | null): Promise<Doc<'courses'> | null> {
  const course = file ? await context.db.get(file.courseId) : null;
  return course?.status === 'planning' && course.context === undefined ? course : null;
}

export const beginSlice = internalMutation({
  args: { fileId: v.id('pdfFiles'), sliceIndex: v.number() },
  handler: async (context, { fileId, sliceIndex }): Promise<SliceWork | null> => {
    const file = await context.db.get(fileId);
    const slice = file?.slices[sliceIndex];
    if (!file || !slice || slice.readingStorageId || !(await loadReadingCourse(context, file))) return null;
    await patchSlice(context, file, sliceIndex, { attempts: slice.attempts + 1 });
    const { storageId, firstPage, lastPage } = slice;
    return { storageId, firstPage, lastPage, textStorageId: file.textStorageId };
  }
});

async function logSliceNotes(context: MutationCtx, courseId: Id<'courses'>, notes: SliceNotes): Promise<void> {
  for (const [note, pageNumbers] of Object.entries(notes) as [keyof SliceNotes, number[]][]) {
    if (pageNumbers.length > 0)
      await logEvent(context, courseId, `${NOTE_TEXTS[note]}: page ${pageNumbers.join(', ')}`, 'warn');
  }
}

export const saveSlice = internalMutation({
  args: { fileId: v.id('pdfFiles'), sliceIndex: v.number(), readingStorageId: v.id('_storage'), notes: sliceNotes },
  handler: async (context, { fileId, sliceIndex, readingStorageId, notes }): Promise<void> => {
    const file = await context.db.get(fileId);
    const course = await loadReadingCourse(context, file);
    if (!file || !course || file.slices[sliceIndex].readingStorageId) {
      await context.storage.delete(readingStorageId);
      return;
    }
    const slices = await patchSlice(context, file, sliceIndex, { readingStorageId });
    await context.db.patch(course._id, { pdfReading: readProgress(file.filename, slices) });
    await logEvent(context, course._id, `Read ${describeSlice(slices[sliceIndex])}`);
    await logSliceNotes(context, course._id, notes);
    if (slices.some((slice) => !slice.readingStorageId)) return;
    await context.db.patch(course._id, { status: 'queued', attempts: 0 });
    await context.scheduler.runAfter(0, internal.generate.actions.plan, { courseId: course._id });
  }
});

export const failSlice = internalMutation({
  args: { fileId: v.id('pdfFiles'), sliceIndex: v.number(), problem: v.string() },
  handler: async (context, { fileId, sliceIndex, problem }): Promise<void> => {
    const file = await context.db.get(fileId);
    const course = await loadReadingCourse(context, file);
    if (!file || !course) return;
    const slice = file.slices[sliceIndex];
    if (slice.attempts >= MAX_SLICE_ATTEMPTS) {
      await failCourse(context, course, `Could not read ${describeSlice(slice)}: ${problem.slice(0, 300)}`);
      return;
    }
    await logEvent(context, course._id, `Reading ${describeSlice(slice)} again: ${problem}`, 'warn');
    await context.scheduler.runAfter(RETRY_DELAY_MILLISECONDS, internal.pdf.readSlice.readSlice, {
      fileId,
      sliceIndex
    });
  }
});
