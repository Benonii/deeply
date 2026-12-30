import { v } from 'convex/values';

import { internal } from '../_generated/api';
import { internalAction, internalMutation, internalQuery } from '../_generated/server';
import { readGeneratedLearnerCourseId } from '../lib/courseCards';
import { readCourseSource } from '../player/courseSource';
import { canEmbed, embedTexts } from './embeddings';
import { buildSearchRows, planIndexChanges } from './rows';

import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import type { SearchRowDraft } from './types';

const APPLY_BATCH_SIZE = 32;

const REINDEX_SPACING_MILLISECONDS = 2000;

const searchRowDraft = v.object({
  rowKey: v.string(),
  kind: v.union(v.literal('course'), v.literal('section'), v.literal('term'), v.literal('claim')),
  title: v.string(),
  text: v.string(),
  textHash: v.string(),
  moduleNumber: v.optional(v.number()),
  moduleId: v.optional(v.string()),
  moduleTitle: v.optional(v.string()),
  sectionId: v.optional(v.string()),
  url: v.optional(v.string()),
  embedding: v.optional(v.array(v.float64()))
});

export function scheduleCourseIndex(context: MutationCtx, courseDocumentId: Id<'courses'>) {
  return context.scheduler.runAfter(0, internal.courseSearch.indexing.indexCourse, { courseDocumentId });
}

export function listCourseRows(context: QueryCtx, courseId: string) {
  return context.db
    .query('courseSearchRows')
    .withIndex('by_course', (indexRange) => indexRange.eq('courseId', courseId))
    .collect();
}

function readSearchSummary(context: QueryCtx, courseId: string) {
  return context.db
    .query('courseSearchSummaries')
    .withIndex('by_course', (indexRange) => indexRange.eq('courseId', courseId))
    .unique();
}

async function summarizeStoredRows(context: QueryCtx, courseId: string): Promise<Doc<'courseSearchSummaries'>['rows']> {
  return (await listCourseRows(context, courseId)).map((row) => ({
    rowID: row._id,
    rowKey: row.rowKey,
    textHash: row.textHash,
    hasEmbedding: row.embedding !== undefined
  }));
}

export async function deleteCourseSearchRows(context: MutationCtx, courseId: string): Promise<void> {
  const summary = await readSearchSummary(context, courseId);
  if (summary) await context.db.delete(summary._id);
  for (const row of await listCourseRows(context, courseId)) await context.db.delete(row._id);
}

export const readIndexPlan = internalQuery({
  args: { courseDocumentId: v.id('courses'), canEmbed: v.boolean() },
  handler: async (context, { courseDocumentId, canEmbed: isEmbeddingAvailable }) => {
    const course = await context.db.get(courseDocumentId);
    if (course?.status !== 'ready') return null;
    const courseId = readGeneratedLearnerCourseId(course.slug);
    const source = await readCourseSource(context, courseId, course.ownerId);
    if (!source) return null;
    const summary = await readSearchSummary(context, courseId);
    const stored = summary?.rows ?? (await summarizeStoredRows(context, courseId));
    const plan = planIndexChanges(buildSearchRows(source), stored, isEmbeddingAvailable);
    return { ownerId: course.ownerId, courseId, hasSummary: summary !== null, ...plan };
  }
});

export const applyIndexChanges = internalMutation({
  args: {
    ownerId: v.string(),
    courseId: v.string(),
    rows: v.array(searchRowDraft),
    removedKeys: v.array(v.string())
  },
  handler: async (context, { ownerId, courseId, rows, removedKeys }) => {
    const summary = await readSearchSummary(context, courseId);
    const storedRows = summary?.rows ?? (await summarizeStoredRows(context, courseId));
    const storedByKey = new Map(storedRows.map((row) => [row.rowKey, row]));
    for (const row of rows) {
      const existing = storedByKey.get(row.rowKey);
      const fields = { ...row, ownerId, courseId };
      if (existing) await context.db.replace(existing.rowID, fields);
      const rowID = existing?.rowID ?? (await context.db.insert('courseSearchRows', fields));
      storedByKey.set(row.rowKey, {
        rowID,
        rowKey: row.rowKey,
        textHash: row.textHash,
        hasEmbedding: row.embedding !== undefined
      });
    }
    for (const rowKey of removedKeys) {
      const existing = storedByKey.get(rowKey);
      if (existing) await context.db.delete(existing.rowID);
      storedByKey.delete(rowKey);
    }
    const savedRows = [...storedByKey.values()];
    if (summary) await context.db.patch(summary._id, { rows: savedRows });
    else await context.db.insert('courseSearchSummaries', { courseId, rows: savedRows });
  }
});

async function embedDrafts(drafts: SearchRowDraft[]): Promise<SearchRowDraft[]> {
  try {
    const vectors = await embedTexts(drafts.map((draft) => draft.text));
    if (!vectors) return drafts;
    return drafts.map((draft, index) => ({ ...draft, embedding: vectors[index] }));
  } catch (error) {
    console.warn(`course search indexing could not embed: ${String(error)}`);
    return drafts;
  }
}

export const indexCourse = internalAction({
  args: { courseDocumentId: v.id('courses') },
  handler: async (actionContext, { courseDocumentId }) => {
    const plan = await actionContext.runQuery(internal.courseSearch.indexing.readIndexPlan, {
      courseDocumentId,
      canEmbed: canEmbed()
    });
    if (!plan) return;
    const { ownerId, courseId, hasSummary, changed, removedKeys } = plan;
    for (let start = 0; start < changed.length; start += APPLY_BATCH_SIZE) {
      const rows = await embedDrafts(changed.slice(start, start + APPLY_BATCH_SIZE));
      await actionContext.runMutation(internal.courseSearch.indexing.applyIndexChanges, {
        ownerId,
        courseId,
        rows,
        removedKeys: []
      });
    }
    const isSummaryMissing = !hasSummary && changed.length === 0;
    if (removedKeys.length === 0 && !isSummaryMissing) return;
    await actionContext.runMutation(internal.courseSearch.indexing.applyIndexChanges, {
      ownerId,
      courseId,
      rows: [],
      removedKeys
    });
  }
});

export const reindexAllCourses = internalMutation({
  args: {},
  handler: async (context) => {
    const courses = await context.db.query('courses').collect();
    const ready = courses.filter((course) => course.status === 'ready');
    for (const [position, course] of ready.entries())
      await context.scheduler.runAfter(
        position * REINDEX_SPACING_MILLISECONDS,
        internal.courseSearch.indexing.indexCourse,
        {
          courseDocumentId: course._id
        }
      );
    return ready.length;
  }
});
