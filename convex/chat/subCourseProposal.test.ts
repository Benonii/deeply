import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pythonGeneratorsCourse } from '../lib/fixtures/pythonGenerators';
import { NO_COURSE_PROBLEM } from '../lib/subCourses';
import { proposeSubCourse, UNREADABLE_COURSE_PROBLEM } from './subCourseProposal';

import type { CourseSource } from '../player/types';

const source: CourseSource = {
  title: pythonGeneratorsCourse.pack.title,
  tagline: pythonGeneratorsCourse.pack.tagline,
  summary: pythonGeneratorsCourse.pack.summary,
  map: pythonGeneratorsCourse.map,
  modules: pythonGeneratorsCourse.pack.modules
};

const pane = { moduleId: 'writing-generators', sectionId: 'why-memory-stays-flat' };

const readable = { course: source, pane, learnerCourseId: 'python-generators' };

describe('offering a sub-course from the chat', () => {
  it('anchors the offer at the module and section open in the pane', () => {
    assert.deepEqual(proposeSubCourse(readable, { topic: '  Generator   send and throw ' }), {
      kind: 'proposed',
      topic: 'Generator send and throw',
      parentCourseTitle: 'Python generators, Deeply',
      anchor: { moduleId: 'writing-generators', sectionId: 'why-memory-stays-flat' },
      moduleNumber: 2,
      moduleTitle: 'Writing generators',
      sectionTitle: 'Why memory stays flat'
    });
  });

  it('uses the module the model names, without a section from another module', () => {
    const outcome = proposeSubCourse(readable, {
      topic: 'StopIteration in depth',
      goal: 'debug loops',
      module: '1'
    });
    assert.equal(outcome.kind, 'proposed');
    if (outcome.kind !== 'proposed') return;
    assert.deepEqual(outcome.anchor, { moduleId: 'iterator-protocol' });
    assert.equal(outcome.goal, 'debug loops');
    assert.equal(outcome.sectionTitle, undefined);
  });

  it('falls back to the first module when the pane is closed', () => {
    const outcome = proposeSubCourse({ ...readable, pane: null }, { topic: 'Generator send and throw' });
    assert.equal(outcome.kind === 'proposed' ? outcome.moduleNumber : null, 1);
  });

  it('refuses a chat with no course and a topic that is too short', () => {
    assert.deepEqual(
      proposeSubCourse({ course: null, pane: null, learnerCourseId: null }, { topic: 'Generator send' }),
      {
        kind: 'rejected',
        problem: NO_COURSE_PROBLEM
      }
    );
    assert.equal(proposeSubCourse(readable, { topic: 'x' }).kind, 'rejected');
  });

  it('points to Go deeper on a selection when the chat cannot read its course', () => {
    const unreadable = { course: null, pane: null, learnerCourseId: 'convex' };
    assert.deepEqual(proposeSubCourse(unreadable, { topic: 'Sync protocol in depth' }), {
      kind: 'rejected',
      problem: UNREADABLE_COURSE_PROBLEM
    });
    const building = { course: null, pane: null, learnerCourseId: 'g-split-custody' };
    assert.deepEqual(proposeSubCourse(building, { topic: 'GHASH in depth' }), {
      kind: 'rejected',
      problem: NO_COURSE_PROBLEM
    });
  });
});
