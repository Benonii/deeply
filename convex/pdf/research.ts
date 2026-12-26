import { internal } from '../_generated/api';
import { findCoursePDF } from './files';

import type { Doc } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';

export async function startReading(context: MutationCtx, course: Doc<'courses'>): Promise<boolean> {
  const file = course.kind === 'pdf' ? await findCoursePDF(context, course._id) : null;
  const unread = file?.slices.flatMap((slice, sliceIndex) => (slice.readingStorageId ? [] : [sliceIndex])) ?? [];
  if (!file || unread.length === 0) return false;
  await context.db.patch(course._id, { status: 'planning', attempts: (course.attempts ?? 0) + 1 });
  for (const sliceIndex of unread)
    await context.scheduler.runAfter(0, internal.pdf.readSlice.readSlice, { fileId: file._id, sliceIndex });
  return true;
}

export async function startResearch(context: MutationCtx, course: Doc<'courses'>): Promise<void> {
  if (await startReading(context, course)) return;
  await context.scheduler.runAfter(0, internal.generate.actions.plan, { courseId: course._id });
}
