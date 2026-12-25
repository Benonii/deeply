import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildSearchRows } from '../courseSearch/rows';
import { findOtherCourseMatch } from '../courseSearch/search';
import { readGeneratedLearnerCourseId } from '../lib/courseCards';
import { pythonGeneratorsSource } from '../lib/fixtures/pythonGenerators';
import { secretStorageSource } from '../lib/fixtures/secretStorage';
import { createMemoryDatabase } from '../lib/memoryDatabase.fixture';
import { NO_COURSE_PROBLEM } from '../lib/subCourses';
import { offerSubCourse } from './subCourseOffer';

import type { ActionCtx, MutationCtx } from '../_generated/server';
import type { CourseSource } from '../player/types';
import type { SubCourseOfferSource, SubCourseRequest } from './types';

const LEARNER = 'user-learner';

const OTHER_LEARNER = 'user-other-learner';

const OPEN_SLUG = 'python-generators';

const OTHER_SLUG = 'secret-storage';

async function indexCourse({ db }: MutationCtx, ownerId: string, slug: string, source: CourseSource) {
  const courseId = readGeneratedLearnerCourseId(slug);
  for (const row of buildSearchRows(source)) await db.insert('courseSearchRows', { ...row, ownerId, courseId });
  return db.insert('chats', { ownerId, title: source.title, courseId: slug, updatedAt: 1 });
}

const findMatch = (
  findOtherCourseMatch as unknown as { _handler: (context: MutationCtx, search: unknown) => Promise<unknown> }
)._handler;

async function offer(request: SubCourseRequest, otherOwner = LEARNER, fields: Partial<SubCourseOfferSource> = {}) {
  const { context } = createMemoryDatabase();
  await indexCourse(context, LEARNER, OPEN_SLUG, pythonGeneratorsSource);
  const otherChatId = await indexCourse(context, otherOwner, OTHER_SLUG, secretStorageSource);
  const runQuery = (_reference: unknown, search: unknown) => findMatch(context, search);
  const outcome = await offerSubCourse(
    {
      actionContext: { runQuery } as unknown as ActionCtx,
      userId: LEARNER,
      course: pythonGeneratorsSource,
      pane: { moduleId: 'writing-generators', sectionId: 'why-memory-stays-flat' },
      learnerCourseId: readGeneratedLearnerCourseId(OPEN_SLUG),
      ...fields
    },
    request
  );
  return { outcome, otherChatId };
}

describe('offering a sub-course', () => {
  it('points at another course that mentions the topic, and keeps the offer', async () => {
    const { outcome, otherChatId } = await offer({ topic: 'password hashing with a salt' });
    assert.equal(outcome.kind, 'covered');
    if (outcome.kind !== 'covered') return;
    assert.equal(outcome.match.courseId, readGeneratedLearnerCourseId(OTHER_SLUG));
    assert.equal(outcome.match.courseTitle, 'Secret storage, Deeply');
    assert.equal(outcome.match.moduleTitle, 'From passwords to keys');
    assert.equal(outcome.match.link, `/chat/${otherChatId}?m=2`);
    assert.equal(outcome.proposal.topic, 'password hashing with a salt');
  });

  it('finds a section that uses other endings of every word of the topic', async () => {
    for (const topic of ['guesses', 'hashed salts', 'stretching passwords'])
      assert.equal((await offer({ topic })).outcome.kind, 'covered', topic);
  });

  it('offers it, and says nothing matched, when only the open course teaches the topic', async () => {
    const { outcome } = await offer({ topic: 'generator memory' });
    assert.equal(outcome.kind === 'proposed' && outcome.otherCourses, 'noMatch');
  });

  it('never points at a course another learner owns', async () => {
    const { outcome } = await offer({ topic: 'password hashing with a salt' }, OTHER_LEARNER);
    assert.equal(outcome.kind === 'proposed' && outcome.otherCourses, 'noMatch');
  });

  it('points at a course by its title when no section says the words', async () => {
    const { outcome, otherChatId } = await offer({ topic: 'secret storage' });
    assert.equal(outcome.kind === 'covered' && outcome.match.link, `/chat/${otherChatId}`);
  });

  it('refuses a chat that has no course of its own before it searches', async () => {
    const { outcome } = await offer({ topic: 'password hashing' }, LEARNER, { course: null, learnerCourseId: null });
    assert.deepEqual(outcome, { kind: 'rejected', problem: NO_COURSE_PROBLEM });
  });
});
