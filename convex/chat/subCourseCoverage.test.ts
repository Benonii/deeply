import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { chatCourse, createSearchActionContext, otherCourse } from '../courseSearch/courseSearch.fixture';
import { CHAT_COURSE_ID, OTHER_COURSE_ID, OTHER_COURSE_SLUG } from '../courseSearch/courseSearch.fixture';
import { SEARCH_OWNER, STRANGER_OWNER, seedSearchedCourses } from '../courseSearch/courseSearch.fixture';
import { withFakeEmbeddings } from '../courseSearch/courseSearch.fixture';
import { pythonGeneratorsSource } from '../lib/fixtures/pythonGenerators';
import { NO_COURSE_PROBLEM } from '../lib/subCourses';
import { findCoveringCourse, listTopicWords } from './subCourseCoverage';
import { buildChatTools } from './tools';

import type { CoursePageHit } from '../courseSearch/types';
import type { SeededSearch } from '../courseSearch/courseSearch.fixture';
import type { ProposeSubCourseOutcome } from '../lib/types';
import type { CourseSource } from '../player/types';

const toolCall = { toolCallId: 'call-1', messages: [] };

function buildCoveredHit(fields: Partial<CoursePageHit> = {}): CoursePageHit {
  return {
    kind: 'section',
    courseId: OTHER_COURSE_ID,
    courseTitle: 'Secret storage, Deeply',
    courseChatId: 'chats:1',
    title: 'Slow on purpose',
    snippet: 'A key derivation function turns a password into a key first.',
    moduleNumber: 2,
    moduleTitle: 'From passwords to keys',
    link: '/chat/chats:1?m=2',
    ...fields
  };
}

async function offerSubCourse(
  seeded: SeededSearch,
  topic: string,
  openCourse: CourseSource | null = pythonGeneratorsSource
): Promise<ProposeSubCourseOutcome> {
  const tools = buildChatTools({
    actionContext: createSearchActionContext(seeded),
    userId: SEARCH_OWNER,
    chatId: 'chats:1',
    course: openCourse,
    editScope: null,
    pane: { moduleId: 'writing-generators', sectionId: 'why-memory-stays-flat' },
    learnerCourseId: CHAT_COURSE_ID
  });
  const execute = tools.start_sub_course.execute as unknown as (
    input: { topic: string },
    options: typeof toolCall
  ) => Promise<ProposeSubCourseOutcome>;
  return execute({ topic }, toolCall);
}

describe('offering a sub-course when another course already teaches the topic', () => {
  it('points at that course and its module instead of offering one', async () => {
    await withFakeEmbeddings(async () => {
      const seeded = await seedSearchedCourses([chatCourse, otherCourse]);
      assert.deepEqual(await offerSubCourse(seeded, 'key derivation'), {
        kind: 'covered',
        courseId: OTHER_COURSE_ID,
        courseTitle: 'Secret storage, Deeply',
        moduleNumber: 2,
        moduleTitle: 'From passwords to keys',
        link: `/chat/${seeded.chatIdBySlug.get(OTHER_COURSE_SLUG)}?m=2`
      });
    });
  });

  it('offers the sub-course when no other course of theirs teaches it', async () => {
    await withFakeEmbeddings(async () => {
      const seeded = await seedSearchedCourses([chatCourse, otherCourse]);
      const outcome = await offerSubCourse(seeded, 'generator send and throw');
      assert.equal(outcome.kind, 'proposed');
    });
  });

  it('still refuses a chat that has no course of its own', async () => {
    await withFakeEmbeddings(async () => {
      const seeded = await seedSearchedCourses([chatCourse, otherCourse]);
      assert.deepEqual(await offerSubCourse(seeded, 'key derivation', null), {
        kind: 'rejected',
        problem: NO_COURSE_PROBLEM
      });
    });
  });

  it('ignores a course another learner owns', async () => {
    await withFakeEmbeddings(async () => {
      const seeded = await seedSearchedCourses([chatCourse, { ...otherCourse, ownerId: STRANGER_OWNER }]);
      const outcome = await offerSubCourse(seeded, 'key derivation');
      assert.equal(outcome.kind, 'proposed');
    });
  });
});

describe('reading the course that covers a topic', () => {
  it('drops the common words and the brackets from the topic', () => {
    assert.deepEqual(listTopicWords('how a key is derived from the password'), ['key', 'derived', 'password']);
    assert.deepEqual(listTopicWords('key derivation function (KDF)'), ['key', 'derivation', 'function', 'kdf']);
  });

  it('takes a hit only when it mentions every word of the topic', () => {
    const topicWords = listTopicWords('key derivation');
    assert.equal(findCoveringCourse([buildCoveredHit()], topicWords)?.courseId, OTHER_COURSE_ID);
    assert.equal(findCoveringCourse([buildCoveredHit({ snippet: 'A password is short' })], topicWords), null);
  });

  it('takes only a hit that opens at a module, so the card always has somewhere to go', () => {
    const topicWords = listTopicWords('key derivation');
    assert.equal(findCoveringCourse([buildCoveredHit({ kind: 'term' })], topicWords), null);
    assert.equal(findCoveringCourse([buildCoveredHit({ moduleNumber: undefined })], topicWords), null);
    assert.equal(findCoveringCourse([buildCoveredHit({ courseTitle: '' })], topicWords), null);
  });

  it('reads past the glossary and claim hits that rank above the section', () => {
    const topicWords = listTopicWords('key derivation');
    const hits = [
      buildCoveredHit({ kind: 'term', moduleNumber: undefined, moduleTitle: undefined }),
      buildCoveredHit({ kind: 'claim', moduleNumber: undefined, moduleTitle: undefined }),
      buildCoveredHit()
    ];
    assert.equal(findCoveringCourse(hits, topicWords)?.moduleNumber, 2);
  });
});
