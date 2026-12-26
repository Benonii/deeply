import { v } from 'convex/values';

import { mutation, query } from '../_generated/server';
import { readCourseBySlug } from '../chatCourses';
import { insertChat, readOwnerId } from '../chats';
import { placeCourse } from '../coursePlacement';
import { normalizeTopic, readGoalProblem, readTopicProblem } from '../lib/courseRequests';
import { findCoursePDF } from './files';
import { PDF_MEDIA_TYPE, PDF_TEXT_MAX_BYTES, PDF_TEXT_MEDIA_TYPE } from './limits';
import { readProgress } from './progress';
import { startResearch } from './research';
import { readSlicesProblem } from './sliceRules';
import { claimUploads, readUploadSize } from './uploads';
import { pdfSliceUpload } from './validators';

import type { Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';
import type { PlacedCourse } from '../lib/types';
import type { PDFPageSource, PDFUpload, StartPDFCourseOutcome } from './types';

const FILENAME_MAX_LENGTH = 200;

const TEXT_PROBLEM = 'The text of these pages did not upload. Choose the PDF again.';

async function readUploadProblem(context: MutationCtx, ownerId: string, upload: PDFUpload): Promise<string | null> {
  const sizes = await Promise.all(
    upload.slices.map(({ storageId }) => readUploadSize(context, ownerId, storageId, PDF_MEDIA_TYPE))
  );
  const textSize = await readUploadSize(context, ownerId, upload.textStorageId, PDF_TEXT_MEDIA_TYPE);
  const isTextUploaded = textSize !== null && textSize <= PDF_TEXT_MAX_BYTES;
  return readSlicesProblem(upload.slices, sizes) ?? (isTextUploaded ? null : TEXT_PROBLEM);
}

async function linkNewChat(
  context: MutationCtx,
  ownerId: string,
  { title, goal }: PDFUpload,
  { courseId, slug }: PlacedCourse
): Promise<Id<'chats'>> {
  const chatId = await insertChat(context, ownerId, title, { courseId: slug });
  const requestId = await context.db.insert('courseRequests', {
    ownerId,
    topic: title,
    ...(goal ? { goal } : {}),
    status: 'writing',
    stepsDone: [],
    courseId,
    origin: 'chat',
    chatId,
    isServerBuilt: true,
    updatedAt: Date.now()
  });
  await context.db.patch(chatId, { requestId });
  return chatId;
}

async function insertPDFCourse(
  context: MutationCtx,
  ownerId: string,
  upload: PDFUpload
): Promise<StartPDFCourseOutcome> {
  const { title, goal, filename, textStorageId, slices } = upload;
  const placed = await placeCourse(context, ownerId, { topic: title, kind: 'pdf' });
  if (placed.status === 'credits') return { kind: 'outOfCredits', needed: placed.needed };
  if (placed.status === 'rate') return { kind: 'rateLimited', retryAfterMs: placed.retryAfterMs };
  await claimUploads(context, [textStorageId, ...slices.map(({ storageId }) => storageId)]);
  const file = {
    title,
    filename: filename.slice(0, FILENAME_MAX_LENGTH),
    ...(goal ? { goal } : {}),
    textStorageId,
    slices: slices.map((slice) => ({ ...slice, attempts: 0 }))
  };
  await context.db.insert('pdfFiles', { ownerId, courseId: placed.courseId, ...file, createdAt: Date.now() });
  await context.db.patch(placed.courseId, { pdfReading: readProgress(file.filename, file.slices) });
  const chatId = await linkNewChat(context, ownerId, upload, placed);
  const course = await context.db.get(placed.courseId);
  if (course) await startResearch(context, course);
  return { kind: 'started', chatId, slug: placed.slug };
}

export const start = mutation({
  args: {
    title: v.string(),
    goal: v.string(),
    filename: v.string(),
    textStorageId: v.id('_storage'),
    slices: v.array(pdfSliceUpload)
  },
  handler: async (context, input): Promise<StartPDFCourseOutcome> => {
    const ownerId = await readOwnerId(context);
    if (!ownerId) return { kind: 'signedOut' };
    const upload = { ...input, title: normalizeTopic(input.title), goal: input.goal.trim() };
    const problem =
      readTopicProblem(upload.title) ??
      readGoalProblem(upload.goal) ??
      (await readUploadProblem(context, ownerId, upload));
    return problem ? { kind: 'rejected', problem } : insertPDFCourse(context, ownerId, upload);
  }
});

export const pageSource = query({
  args: { slug: v.string(), pageNumber: v.number() },
  handler: async (context, { slug, pageNumber }): Promise<PDFPageSource | null> => {
    const ownerId = await readOwnerId(context);
    const course = ownerId ? await readCourseBySlug(context, slug) : null;
    if (!course || course.ownerId !== ownerId) return null;
    const file = await findCoursePDF(context, course._id);
    const slice = file?.slices.find(({ firstPage, lastPage }) => pageNumber >= firstPage && pageNumber <= lastPage);
    const sliceURL = slice ? await context.storage.getUrl(slice.storageId) : null;
    if (!file || !slice || !sliceURL) return null;
    return {
      sliceURL,
      pageNumber,
      positionInSlice: pageNumber - slice.firstPage + 1,
      firstPage: file.slices[0].firstPage,
      lastPage: file.slices[file.slices.length - 1].lastPage,
      filename: file.filename
    };
  }
});
