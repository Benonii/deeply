import { v } from 'convex/values';

import { internal } from '../_generated/api';
import { action, internalQuery } from '../_generated/server';
import { currentUser } from '../auth';
import { rateLimiter } from '../rateLimits';
import { listQueryWords, readSnippet } from '../chat/courseTools';
import { readCourseSource, readGeneratedCourseSlug } from '../player/courseSource';
import { embedQuery } from './embeddings';
import { isLinkedHit, listPageHits, PAGE_SEARCH_MAX_LENGTH, PAGE_SEARCH_MIN_LENGTH } from './pageSearch';
import { fuseRankings } from './rank';
import { listSearchTerms, mentionsEveryWord } from './topicWords';

import type { Doc, Id } from '../_generated/dataModel';
import type { ActionCtx, QueryCtx } from '../_generated/server';
import type { CoursePageHit, CoursePageSearch, CourseRowHit, CourseRowSearch } from './types';

const CANDIDATE_LIMIT = 8;

const TOPIC_CANDIDATE_LIMIT = 256;

export const HIT_LIMIT = 5;

export interface CourseRowQuery {
  ownerId: string;
  query: string;
  courseId?: string;
}

export const searchText = internalQuery({
  args: { ownerId: v.string(), query: v.string(), courseId: v.optional(v.string()) },
  handler: async (context, { ownerId, query, courseId }) => {
    const rows = await context.db
      .query('courseSearchRows')
      .withSearchIndex('search_text', (search) => {
        const byOwner = search.search('text', query).eq('ownerId', ownerId);
        return courseId ? byOwner.eq('courseId', courseId) : byOwner;
      })
      .take(CANDIDATE_LIMIT);
    return rows.map((row) => row._id);
  }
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

async function readRowHits(
  context: QueryCtx,
  ownerId: string,
  rows: Doc<'courseSearchRows'>[],
  words: string[]
): Promise<CourseRowHit[]> {
  const courseIds = [...new Set(rows.map((row) => row.courseId))];
  const courses = new Map(
    await Promise.all(
      courseIds.map(
        async (courseId) =>
          [
            courseId,
            {
              title: await readCourseTitle(context, ownerId, courseId),
              chatId: await readCourseChatId(context, ownerId, courseId)
            }
          ] as const
      )
    )
  );
  return rows.map((row) => {
    const course = courses.get(row.courseId);
    return toHit(row, course?.title ?? '', course?.chatId ?? null, words);
  });
}

export const readHits = internalQuery({
  args: { ownerId: v.string(), rowIds: v.array(v.id('courseSearchRows')), words: v.array(v.string()) },
  handler: async (context, { ownerId, rowIds, words }): Promise<CourseRowHit[]> => {
    const rows = (await Promise.all(rowIds.map((rowId) => context.db.get(rowId)))).flatMap((row) =>
      row && row.ownerId === ownerId ? [row] : []
    );
    return readRowHits(context, ownerId, rows, words);
  }
});

export const findOtherCourseMatch = internalQuery({
  args: { ownerId: v.string(), topicWords: v.array(v.string()), openCourseId: v.union(v.string(), v.null()) },
  handler: async (context, { ownerId, topicWords, openCourseId }): Promise<CoursePageHit | null> => {
    const rows = await context.db
      .query('courseSearchRows')
      .withSearchIndex('search_text', (search) =>
        search.search('text', listSearchTerms(topicWords).join(' ')).eq('ownerId', ownerId)
      )
      .take(TOPIC_CANDIDATE_LIMIT);
    const matching = rows
      .filter((row) => row.courseId !== openCourseId && (row.kind === 'section' || row.kind === 'course'))
      .filter((row) => mentionsEveryWord(`${row.moduleTitle ?? ''} ${row.text}`, topicWords));
    const hits = (await readRowHits(context, ownerId, matching, topicWords)).filter(isLinkedHit);
    return hits.find((hit) => hit.kind === 'section') ?? hits[0] ?? null;
  }
});

async function searchByMeaning(actionContext: ActionCtx, { ownerId, query, courseId }: CourseRowQuery) {
  const vector = await embedQuery(query);
  if (!vector) return [];
  const matches = await actionContext.vectorSearch('courseSearchRows', 'by_embedding', {
    vector,
    limit: CANDIDATE_LIMIT,
    filter: (filter) => (courseId ? filter.eq('courseId', courseId) : filter.eq('ownerId', ownerId))
  });
  return matches.map((match) => match._id);
}

export async function searchCourseRows(actionContext: ActionCtx, search: CourseRowQuery): Promise<CourseRowSearch> {
  const { ownerId, courseId } = search;
  if (courseId) {
    const isIndexed = await actionContext.runQuery(internal.courseSearch.search.hasCourseRows, { ownerId, courseId });
    if (!isIndexed) return { kind: 'notIndexed' };
  }
  const [meaningIds, textIds] = await Promise.all([
    searchByMeaning(actionContext, search),
    actionContext.runQuery(internal.courseSearch.search.searchText, search)
  ]);
  const rowIds: Id<'courseSearchRows'>[] = fuseRankings([meaningIds, textIds], HIT_LIMIT);
  const hits = await actionContext.runQuery(internal.courseSearch.search.readHits, {
    ownerId,
    rowIds,
    words: listQueryWords(search.query)
  });
  return { kind: 'searched', hits };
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
    const search = await searchCourseRows(actionContext, { ownerId: String(user._id), query: trimmedQuery });
    return { kind: 'searched', hits: search.kind === 'searched' ? listPageHits(search.hits) : [] };
  }
});

export const readOwnedCourseSource = internalQuery({
  args: { ownerId: v.string(), courseId: v.string() },
  handler: async (context, { ownerId, courseId }) => {
    const source = await readCourseSource(context, courseId, ownerId);
    if (!source) return null;
    return { source, courseChatId: await readCourseChatId(context, ownerId, courseId) };
  }
});
