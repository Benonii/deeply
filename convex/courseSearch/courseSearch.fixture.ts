import { getFunctionName } from 'convex/server';

import { readGeneratedLearnerCourseId } from '../lib/courseCards';
import { pythonGeneratorsSource } from '../lib/fixtures/pythonGenerators';
import { secretStorageSource } from '../lib/fixtures/secretStorage';
import { createMemoryDatabase } from '../lib/memoryDatabase.fixture';
import { buildFakeEmbedding } from './embeddings';
import { buildSearchRows } from './rows';
import { listTextRowIds, readRowHits } from './search';

import type { FunctionReference } from 'convex/server';
import type { ActionCtx, MutationCtx } from '../_generated/server';
import type { CourseSource } from '../player/types';

export const SEARCH_OWNER = 'user-search-owner';

export const STRANGER_OWNER = 'user-another-learner';

export const CHAT_COURSE_SLUG = 'python-generators';

export const OTHER_COURSE_SLUG = 'secret-storage';

export const CHAT_COURSE_ID = readGeneratedLearnerCourseId(CHAT_COURSE_SLUG);

export const OTHER_COURSE_ID = readGeneratedLearnerCourseId(OTHER_COURSE_SLUG);

interface VectorQuery {
  vector: number[];
  limit?: number;
  filter?: (builder: { eq: (field: string, expected: unknown) => unknown }) => unknown;
}

export interface IndexedFixtureCourse {
  source: CourseSource;
  slug: string;
  ownerId?: string;
}

async function indexCourse(context: MutationCtx, { source, slug, ownerId = SEARCH_OWNER }: IndexedFixtureCourse) {
  const courseId = readGeneratedLearnerCourseId(slug);
  for (const draft of buildSearchRows(source))
    await context.db.insert('courseSearchRows', {
      ...draft,
      ownerId,
      courseId,
      embedding: buildFakeEmbedding(draft.text)
    });
  return context.db.insert('chats', { ownerId, title: source.title, courseId: slug, updatedAt: 1 });
}

export const chatCourse: IndexedFixtureCourse = { source: pythonGeneratorsSource, slug: CHAT_COURSE_SLUG };

export const otherCourse: IndexedFixtureCourse = { source: secretStorageSource, slug: OTHER_COURSE_SLUG };

export async function seedSearchedCourses(courses: IndexedFixtureCourse[]) {
  const memory = createMemoryDatabase();
  const chatIdBySlug = new Map<string, string>();
  for (const course of courses) chatIdBySlug.set(course.slug, await indexCourse(memory.context, course));
  return { ...memory, chatIdBySlug };
}

export type SeededSearch = Awaited<ReturnType<typeof seedSearchedCourses>>;

export async function withFakeEmbeddings(run: () => Promise<void>) {
  const previousSetting = process.env.CHAT_FAKE;
  process.env.CHAT_FAKE = '1';
  try {
    await run();
  } finally {
    process.env.CHAT_FAKE = previousSetting;
  }
}

function readCosineSimilarity(left: number[], right: number[]): number {
  const dotProduct = left.reduce((total, leftValue, position) => total + leftValue * (right[position] ?? 0), 0);
  const length = Math.hypot(...left) * Math.hypot(...right);
  return length === 0 ? 0 : dotProduct / length;
}

function readVectorFilter({ filter }: VectorQuery) {
  let matchesFilter: (row: Record<string, unknown>) => boolean = () => true;
  filter?.({
    eq: (field, expected) => {
      matchesFilter = (row) => row[field] === expected;
      return null;
    }
  });
  return matchesFilter;
}

export function createSearchActionContext({ context, listRows }: SeededSearch): ActionCtx {
  const runQuery = (reference: FunctionReference<'query'>, input: never) => {
    const name = getFunctionName(reference);
    if (name === 'courseSearch/search:searchText') return listTextRowIds(context, input);
    if (name === 'courseSearch/search:readHits') return readRowHits(context, input);
    throw new Error(`unexpected query ${name}`);
  };
  const vectorSearch = async (table: string, _indexName: string, search: VectorQuery) => {
    const matchesFilter = readVectorFilter(search);
    return listRows(table)
      .filter((row) => Array.isArray(row.embedding) && matchesFilter(row))
      .map((row) => ({ _id: row._id, _score: readCosineSimilarity(search.vector, row.embedding as number[]) }))
      .sort((left, right) => right._score - left._score)
      .slice(0, search.limit ?? listRows(table).length);
  };
  return { runQuery, vectorSearch } as unknown as ActionCtx;
}
