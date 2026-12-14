import { v } from 'convex/values';

import { internal } from '../_generated/api';
import { action, internalQuery } from '../_generated/server';
import { currentUser } from '../auth';
import { rateLimiter } from '../rateLimits';
import { listQueryWords, readSnippet } from '../chat/courseTools';
import { readCourseSource, readGeneratedCourseSlug } from '../player/courseSource';
import { embedQuery } from './embeddings';
import { listPageHits, PAGE_SEARCH_MAX_LENGTH, PAGE_SEARCH_MIN_LENGTH } from './pageSearch';
import { fuseRankings } from './rank';

import type { Doc, Id } from '../_generated/dataModel';
import type { ActionCtx, QueryCtx } from '../_generated/server';
import type { CourseRowHit, CourseRowSearch, CoursePageHit, CoursePageSearch } from './types';
import type { CourseRowQuery, OneCourseRowQuery, OtherCoursesRowQuery } from './types';

const CANDIDATE_LIMIT = 8;

const OTHER_COURSE_MEANING_LIMIT = CANDIDATE_LIMIT * 4;

export const HIT_LIMIT = 5;

export async function listTextRowIds(
  context: QueryCtx,
  { ownerId, query, courseId, excludeCourseId }: CourseRowQuery
): Promise<Id<'courseSearchRows'>[]> {
  const matching = context.db.query('courseSearchRows').withSearchIndex('search_text', (search) => {
    const byOwner = search.search('text', query).eq('ownerId', ownerId);
    return courseId ? byOwner.eq('courseId', courseId) : byOwner;
  });
  const scoped = excludeCourseId
    ? matching.filter((check) => check.neq(check.field('courseId'), excludeCourseId))
    : matching;
  const rows = await scoped.take(CANDIDATE_LIMIT);
  return rows.map((row) => row._id);
}

export const searchText = internalQuery({
  args: {
    ownerId: v.string(),
    query: v.string(),
    courseId: v.optional(v.string()),
    excludeCourseId: v.optional(v.string())
  },
  handler: (context, query) => listTextRowIds(context, query)
});

export const hasCourseRows = internalQuery({
  args: { ownerId: v.string(), courseId: v.string() },
  handler: async (context, { ownerId, courseId }) => {
    const row = await context.db
      .query('courseSearchRows')
      .withIndex('by_course', (indexRange) => indexRange.eq('courseId', courseId))
      .first();
    return row?.ownerId === ownerId;
  }
});

async function readCourseTitle(context: QueryCtx, ownerId: string, courseId: string): Promise<string> {
  const overview = await context.db
    .query('courseSearchRows')
    .withIndex('by_course', (indexRange) => indexRange.eq('courseId', courseId).eq('rowKey', 'course'))
    .unique();
  return overview?.ownerId === ownerId ? overview.title : '';
}

async function readCourseChatId(context: QueryCtx, ownerId: string, courseId: string): Promise<string | null> {
  const chatCourseId = readGeneratedCourseSlug(courseId) ?? courseId;
  const chat = await context.db
    .query('chats')
    .withIndex('by_owner_course', (indexRange) => indexRange.eq('ownerId', ownerId).eq('courseId', chatCourseId))
    .first();
  return chat ? String(chat._id) : null;
}

export function readCourseHitLink(chatId: string, moduleNumber: number | undefined): string {
  return moduleNumber === undefined ? `/chat/${chatId}` : `/chat/${chatId}?m=${moduleNumber}`;
}

function toHit(row: Doc<'courseSearchRows'>, courseTitle: string, courseChatId: string | null, words: string[]) {
  const body = row.text.startsWith(row.title) ? row.text.slice(row.title.length) : row.text;
  const hit: CourseRowHit = {
    kind: row.kind,
    courseId: row.courseId,
    courseTitle,
    courseChatId,
    title: row.title,
    snippet: readSnippet(body, words)
  };
  if (row.moduleNumber !== undefined) hit.moduleNumber = row.moduleNumber;
  if (row.moduleId) hit.moduleId = row.moduleId;
  if (row.moduleTitle) hit.moduleTitle = row.moduleTitle;
  if (row.sectionId) hit.sectionId = row.sectionId;
  if (row.url) hit.url = row.url;
  if (courseChatId) hit.link = readCourseHitLink(courseChatId, row.moduleNumber);
  return hit;
}

export async function readRowHits(
  context: QueryCtx,
  { ownerId, rowIds, words }: { ownerId: string; rowIds: Id<'courseSearchRows'>[]; words: string[] }
): Promise<CourseRowHit[]> {
  const rows = (await Promise.all(rowIds.map((rowId) => context.db.get(rowId)))).flatMap((row) =>
    row && row.ownerId === ownerId ? [row] : []
  );
  const courseIds = [...new Set(rows.map((row) => row.courseId))];
  const courses = new Map(
    await Promise.all(
      courseIds.map(async (courseId) => {
        const [title, chatId] = await Promise.all([
          readCourseTitle(context, ownerId, courseId),
          readCourseChatId(context, ownerId, courseId)
        ]);
        return [courseId, { title, chatId }] as const;
      })
    )
  );
  return rows.map((row) => {
    const course = courses.get(row.courseId);
    return toHit(row, course?.title ?? '', course?.chatId ?? null, words);
  });
}

export const readHits = internalQuery({
  args: { ownerId: v.string(), rowIds: v.array(v.id('courseSearchRows')), words: v.array(v.string()) },
  handler: (context, request) => readRowHits(context, request)
});

function readMeaningLimit({ excludeCourseId }: CourseRowQuery): number {
  return excludeCourseId ? OTHER_COURSE_MEANING_LIMIT : CANDIDATE_LIMIT;
}

async function searchByMeaning(actionContext: ActionCtx, indexQuery: CourseRowQuery) {
  const { ownerId, query, courseId } = indexQuery;
  const vector = await embedQuery(query);
  if (!vector) return [];
  const matches = await actionContext.vectorSearch('courseSearchRows', 'by_embedding', {
    vector,
    limit: readMeaningLimit(indexQuery),
    filter: (filter) => (courseId ? filter.eq('courseId', courseId) : filter.eq('ownerId', ownerId))
  });
  return matches.map((match) => match._id);
}

function readIndexQuery({ ownerId, query, excludeCourseId }: OtherCoursesRowQuery): CourseRowQuery {
  return { ownerId, query, ...(excludeCourseId ? { excludeCourseId } : {}) };
}

async function readRankedHits(actionContext: ActionCtx, indexQuery: CourseRowQuery): Promise<CourseRowHit[]> {
  const { excludeCourseId } = indexQuery;
  const [meaningIds, textIds] = await Promise.all([
    searchByMeaning(actionContext, indexQuery),
    actionContext.runQuery(internal.courseSearch.search.searchText, indexQuery)
  ]);
  const candidateLimit = CANDIDATE_LIMIT + readMeaningLimit(indexQuery);
  const rowIds: Id<'courseSearchRows'>[] = fuseRankings([meaningIds, textIds], candidateLimit);
  const hits = await actionContext.runQuery(internal.courseSearch.search.readHits, {
    ownerId: indexQuery.ownerId,
    rowIds,
    words: listQueryWords(indexQuery.query)
  });
  return excludeCourseId ? hits.filter((hit) => hit.courseId !== excludeCourseId) : hits;
}

export async function searchCourseRows(actionContext: ActionCtx, query: OtherCoursesRowQuery): Promise<CourseRowHit[]> {
  const hits = await readRankedHits(actionContext, readIndexQuery(query));
  return hits.slice(0, HIT_LIMIT);
}

export async function listLinkedCourseHits(
  actionContext: ActionCtx,
  query: OtherCoursesRowQuery
): Promise<CoursePageHit[]> {
  return listPageHits(await readRankedHits(actionContext, readIndexQuery(query)));
}

export async function searchOneCourseRows(
  actionContext: ActionCtx,
  { ownerId, query, courseId }: OneCourseRowQuery
): Promise<CourseRowSearch> {
  const isIndexed = await actionContext.runQuery(internal.courseSearch.search.hasCourseRows, { ownerId, courseId });
  if (!isIndexed) return { kind: 'notIndexed' };
  const hits = await readRankedHits(actionContext, { ownerId, query, courseId });
  return { kind: 'searched', hits: hits.slice(0, HIT_LIMIT) };
}

export const searchMine = action({
  args: { query: v.string() },
  handler: async (actionContext, { query }): Promise<CoursePageSearch> => {
    const trimmedQuery = query.trim().slice(0, PAGE_SEARCH_MAX_LENGTH);
    if (trimmedQuery.length < PAGE_SEARCH_MIN_LENGTH) return { kind: 'searched', hits: [] };
    const user = await currentUser(actionContext);
    if (!user) return { kind: 'signedOut' };
    const userLimit = await rateLimiter.limit(actionContext, 'courseSearch', { key: user._id });
    if (!userLimit.ok) return { kind: 'rate', retryAfterMs: userLimit.retryAfter };
    const globalLimit = await rateLimiter.limit(actionContext, 'courseSearchGlobal');
    if (!globalLimit.ok) return { kind: 'rate', retryAfterMs: globalLimit.retryAfter };
    const hits = await listLinkedCourseHits(actionContext, {
      ownerId: String(user._id),
      query: trimmedQuery,
      excludeCourseId: null
    });
    return { kind: 'searched', hits: hits.slice(0, HIT_LIMIT) };
  }
});

export const readOwnedCourseSource = internalQuery({
  args: { ownerId: v.string(), courseId: v.string() },
  handler: (context, { ownerId, courseId }) => readCourseSource(context, courseId, ownerId)
});
