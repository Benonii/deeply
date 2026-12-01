import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readRetiredCourseRedirect } from './retiredCourseRedirect';

import type { Id } from '../../convex/_generated/dataModel';
import type { ConvertedCourse } from '../../convex/lib/types';

const converted: ConvertedCourse[] = [
  {
    retiredCourseId: 'crdts',
    learnerCourseId: 'g-crdts-and-local-first-sync',
    slug: 'crdts-and-local-first-sync',
    chatId: 'chat-crdts' as Id<'chats'>
  }
];

describe('readRetiredCourseRedirect', () => {
  it('sends an old course link to the learner converted chat', () => {
    assert.equal(readRetiredCourseRedirect(converted, 'crdts'), '/chat/chat-crdts');
  });

  it('opens an old module link in the pane of that chat', () => {
    assert.equal(readRetiredCourseRedirect(converted, 'crdts', 'time-causality'), '/chat/chat-crdts?m=time-causality');
  });

  it('sends a course the learner never studied home', () => {
    assert.equal(readRetiredCourseRedirect(converted, 'convex', 'mental-model'), '/');
    assert.equal(readRetiredCourseRedirect([], 'crdts'), '/');
  });
});
