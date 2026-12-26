import { v } from 'convex/values';
import { z } from 'zod';

import { KEBAB_ID } from '../lib/conceptMapSchema';

export const pdfTextSchema = z.object({
  pages: z
    .array(
      z.object({
        pageNumber: z.number().int().min(1),
        printedLabel: z.string().max(40).nullable(),
        lines: z.array(z.string())
      })
    )
    .min(1)
});

export const pageQuoteRequestSchema = z.object({
  id: z.string().regex(KEBAB_ID),
  page: z.number().int(),
  quote: z.string().min(1)
});

export const leftOutPageSchema = z.object({
  page: z.number().int(),
  figure: z.string().optional(),
  reason: z.string().min(1)
});

export const pdfSliceUpload = v.object({
  storageId: v.id('_storage'),
  firstPage: v.number(),
  lastPage: v.number()
});

export const pdfFileRow = {
  ownerId: v.string(),
  courseId: v.id('courses'),
  title: v.string(),
  filename: v.string(),
  goal: v.optional(v.string()),
  textStorageId: v.id('_storage'),
  slices: v.array(
    v.object({
      storageId: v.id('_storage'),
      firstPage: v.number(),
      lastPage: v.number(),
      attempts: v.number(),
      readingStorageId: v.optional(v.id('_storage'))
    })
  ),
  createdAt: v.number()
};

export const pdfUploadRow = {
  ownerId: v.string(),
  storageId: v.id('_storage'),
  createdAt: v.number()
};

export const pdfReading = v.object({ filename: v.string(), pagesRead: v.number(), pageCount: v.number() });

export const sliceNotes = v.object({
  rereadPages: v.array(v.number()),
  ownTextPages: v.array(v.number()),
  unreadablePages: v.array(v.number()),
  scannedPages: v.array(v.number())
});
