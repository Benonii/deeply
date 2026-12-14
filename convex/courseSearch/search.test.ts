import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { chatCourse, createSearchActionContext, otherCourse } from './courseSearch.fixture';
import { CHAT_COURSE_ID, OTHER_COURSE_ID, OTHER_COURSE_SLUG } from './courseSearch.fixture';
import { SEARCH_OWNER, seedSearchedCourses, withFakeEmbeddings } from './courseSearch.fixture';
import { HIT_LIMIT, searchCourseRows, searchLinkedCourseRows } from './search';

const STRANGER_OWNER = 'user-another-learner';

describe('searching the courses a learner owns', () => {
  it('finds the course that teaches the words, with a link into its chat', async () => {
    await withFakeEmbeddings(async () => {
      const seeded = await seedSearchedCourses([chatCourse, otherCourse]);
      const hits = await searchCourseRows(createSearchActionContext(seeded), {
        ownerId: SEARCH_OWNER,
        query: 'key derivation'
      });
      const hit = hits.find((candidate) => candidate.courseId === OTHER_COURSE_ID && candidate.kind === 'section');
      assert.equal(hit?.courseTitle, 'Secret storage, Deeply');
      assert.equal(hit?.moduleTitle, 'From passwords to keys');
      assert.equal(hit?.link, `/chat/${seeded.chatIdBySlug.get(OTHER_COURSE_SLUG)}?m=2`);
    });
  });

  it('leaves out the course the chat already holds', async () => {
    await withFakeEmbeddings(async () => {
      const seeded = await seedSearchedCourses([chatCourse, otherCourse]);
      const hits = await searchCourseRows(createSearchActionContext(seeded), {
        ownerId: SEARCH_OWNER,
        query: 'how a generator keeps memory flat',
        excludeCourseId: CHAT_COURSE_ID
      });
      assert.equal(
        hits.every((hit) => hit.courseId !== CHAT_COURSE_ID),
        true
      );
    });
  });

  it('fills every slot with a hit the learner can open, even when a course overview ranks first', async () => {
    await withFakeEmbeddings(async () => {
      const seeded = await seedSearchedCourses([chatCourse, otherCourse]);
      const actionContext = createSearchActionContext(seeded);
      const query = { ownerId: SEARCH_OWNER, query: 'key derivation' };
      assert.equal((await searchCourseRows(actionContext, query))[0]?.kind, 'course');
      const linked = await searchLinkedCourseRows(actionContext, query);
      assert.equal(linked.length, HIT_LIMIT);
      assert.equal(
        linked.every((hit) => hit.kind !== 'course' && hit.link.length > 0),
        true
      );
    });
  });

  it('never reaches a course another learner owns', async () => {
    await withFakeEmbeddings(async () => {
      const seeded = await seedSearchedCourses([chatCourse, { ...otherCourse, ownerId: STRANGER_OWNER }]);
      const hits = await searchCourseRows(createSearchActionContext(seeded), {
        ownerId: SEARCH_OWNER,
        query: 'key derivation',
        excludeCourseId: CHAT_COURSE_ID
      });
      assert.deepEqual(hits, []);
    });
  });
});
