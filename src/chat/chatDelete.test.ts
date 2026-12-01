import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readDeleteWarning, readFirstDeleteStep, readSubCourseChoiceLabels } from './chatDelete';

describe('readFirstDeleteStep', () => {
  it('asks for a plain confirm when the chat has no sub-courses', () => {
    assert.deepEqual(readFirstDeleteStep(0), { kind: 'confirm' });
  });

  it('asks what to do with sub-courses when the chat has some', () => {
    assert.deepEqual(readFirstDeleteStep(2), { kind: 'choose', subCourseCount: 2 });
  });
});

describe('readSubCourseChoiceLabels', () => {
  it('names the count when there are several sub-courses', () => {
    assert.deepEqual(readSubCourseChoiceLabels(3), {
      question: 'It has 3 sub-courses. Deleting them deletes their courses and your progress in them too.',
      deleteLabel: 'Delete its 3 sub-courses too',
      keepLabel: 'Keep them as their own chats'
    });
  });

  it('speaks of one sub-course in the singular', () => {
    assert.equal(readSubCourseChoiceLabels(1).deleteLabel, 'Delete its sub-course too');
    assert.equal(readSubCourseChoiceLabels(1).keepLabel, 'Keep it as its own chat');
  });
});

describe('readDeleteWarning', () => {
  it('says a generated course and its progress go with the chat', () => {
    assert.equal(
      readDeleteWarning('generated'),
      'Its course and your progress in it are deleted too. This cannot be undone.'
    );
  });

  it('says a built-in course stays', () => {
    assert.equal(
      readDeleteWarning('builtin'),
      'Its messages are deleted. The course itself stays, with your progress.'
    );
  });

  it('speaks only of messages for a chat without a course', () => {
    assert.equal(readDeleteWarning(null), 'Its messages are deleted. This cannot be undone.');
  });
});
