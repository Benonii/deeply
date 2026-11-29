import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readChatInitials, readChatItemLabel, readChatRowProgress } from './chatRows';

import type { ChatCourseState } from '../../convex/lib/types';

const writingCourse: ChatCourseState = {
  kind: 'generated',
  status: { kind: 'building', stage: 'writing', stepsDone: ['queued', 'researching', 'mapping'] },
  modules: { total: 5, ready: 2, conceptCount: 9 },
  conceptsPassed: 0
};

const readyCourse: ChatCourseState = {
  kind: 'generated',
  status: { kind: 'ready' },
  modules: { total: 5, ready: 5, conceptCount: 8 },
  conceptsPassed: 3
};

const builtinCourse: ChatCourseState = {
  kind: 'builtin',
  status: { kind: 'ready' },
  modules: null,
  conceptsPassed: 0
};

describe('readChatRowProgress', () => {
  it('shows a course being written as building, with modules written and the build share', () => {
    assert.deepEqual(readChatRowProgress(writingCourse, null), { label: 'Building', detail: '2 of 5', percent: 57 });
  });

  it('names the stage while a course is still being researched', () => {
    const researching: ChatCourseState = {
      ...writingCourse,
      status: { kind: 'building', stage: 'researching', stepsDone: ['queued'] },
      modules: null
    };
    assert.deepEqual(readChatRowProgress(researching, null), { label: 'Building', detail: 'Researching', percent: 17 });
  });

  it('measures a ready course by the concepts passed', () => {
    assert.deepEqual(readChatRowProgress(readyCourse, null), { label: 'Ready', detail: '38%', percent: 38 });
  });

  it('never goes past full when old mastery rows outnumber the concepts', () => {
    assert.equal(readChatRowProgress({ ...readyCourse, conceptsPassed: 12 }, null).percent, 100);
  });

  it('leaves out the bar for a ready course without concepts', () => {
    const noConcepts = { ...readyCourse, modules: { total: 3, ready: 3, conceptCount: 0 } };
    assert.deepEqual(readChatRowProgress(noConcepts, null), { label: 'Ready', detail: '', percent: null });
  });

  it('measures a built-in course by the modules done on this device', () => {
    assert.deepEqual(readChatRowProgress(builtinCourse, { done: 3, total: 12 }), {
      label: 'Ready',
      detail: '25%',
      percent: 25
    });
  });

  it('leaves out the bar for a built-in course this copy of the app does not have', () => {
    assert.equal(readChatRowProgress(builtinCourse, null).percent, null);
  });

  it('shows a failed build without a bar', () => {
    const failed: ChatCourseState = { ...writingCourse, status: { kind: 'failed', reason: 'No sources found' } };
    assert.deepEqual(readChatRowProgress(failed, null), { label: 'Failed', detail: '', percent: null });
  });
});

describe('readChatInitials', () => {
  it('uses the first letters of the first two words that carry the topic', () => {
    assert.equal(readChatInitials('How password managers keep secrets, Deeply'), 'PM');
    assert.equal(readChatInitials('How passkeys replace passwords, Deeply'), 'PR');
    assert.equal(readChatInitials('Make me a course on WebGPU compute shaders'), 'WC');
  });

  it('uses two letters of a one word title, keeping its case', () => {
    assert.equal(readChatInitials('CRDTs, Deeply'), 'CR');
    assert.equal(readChatInitials('Convex, Deeply'), 'Co');
    assert.equal(readChatInitials('rust'), 'Ru');
  });

  it('falls back to the plain words when every word is filler, and to a mark when there are none', () => {
    assert.equal(readChatInitials('How to'), 'HT');
    assert.equal(readChatInitials('New chat'), 'NC');
    assert.equal(readChatInitials('   '), '?');
  });
});

describe('readChatItemLabel', () => {
  it('adds the course status to the title', () => {
    assert.equal(readChatItemLabel('CRDTs, Deeply', readyCourse), 'CRDTs, Deeply, ready');
    assert.equal(readChatItemLabel('CRDTs, Deeply', writingCourse), 'CRDTs, Deeply, building');
    assert.equal(readChatItemLabel('New chat', null), 'New chat');
  });
});
