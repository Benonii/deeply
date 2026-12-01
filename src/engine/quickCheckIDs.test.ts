import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { listPackCheckIDs, readAnsweredCheckResults, readCheckResults } from './quickCheckIDs';
import { readQuickCheckID } from './quickCheckIDs';

import type { ModulePack } from '../../convex/lib/courseSchema';
import type { QuickCheckAnswerRow } from '../../convex/lib/types';

const cachingPack: ModulePack = {
  id: 'eviction',
  n: 2,
  title: 'Eviction',
  kicker: 'Policies',
  minutes: 12,
  summary: 'Which entry leaves the cache first.',
  sections: [
    {
      id: 'least-recently-used',
      title: 'Least recently used',
      blocks: [
        { type: 'p', text: 'The entry read longest ago leaves first.' },
        {
          type: 'check',
          q: 'Which entry does LRU evict?',
          options: ['The oldest write', 'The oldest read'],
          answer: 1,
          explain: 'LRU tracks reads.'
        }
      ]
    },
    {
      id: 'least-frequently-used',
      title: 'Least frequently used',
      blocks: [
        {
          type: 'check',
          q: 'What does LFU count?',
          options: ['Reads', 'Bytes'],
          answer: 0,
          explain: 'LFU counts how often an entry is read.'
        }
      ]
    }
  ]
} as ModulePack;

function answer(checkId: string, moduleId: string, isCorrect: boolean): QuickCheckAnswerRow {
  return { userId: 'learner-1', courseId: 'caches', moduleId, checkId, choice: 0, isCorrect, updatedAt: 1 };
}

describe('quick check ids', () => {
  it('lists every check in a pack with the id the reader saves it under', () => {
    assert.deepEqual(listPackCheckIDs(cachingPack), [
      'check:eviction/least-recently-used/1',
      'check:eviction/least-frequently-used/0'
    ]);
  });

  it('gives a hand-written check the same id on every render and a different id per question', () => {
    const first = readQuickCheckID('functions', 'Which runtime runs a query?');
    assert.equal(first, readQuickCheckID('functions', 'Which runtime runs a query?'));
    assert.notEqual(first, readQuickCheckID('functions', 'Which runtime runs an action?'));
    assert.notEqual(first, readQuickCheckID('database', 'Which runtime runs a query?'));
    assert.ok(first.startsWith('check:functions/'));
  });
});

describe('quick check results', () => {
  it('reads one result per listed check, null when unanswered', () => {
    const answers = new Map([
      ['check:eviction/least-recently-used/1', answer('check:eviction/least-recently-used/1', 'eviction', false)]
    ]);
    assert.deepEqual(readCheckResults(listPackCheckIDs(cachingPack), answers), ['fail', null]);
  });

  it('reads only the answers saved for one module when its checks cannot be listed', () => {
    const answers = new Map([
      ['check:functions/a', answer('check:functions/a', 'functions', true)],
      ['check:database/b', answer('check:database/b', 'database', false)]
    ]);
    assert.deepEqual(readAnsweredCheckResults('functions', answers), ['pass']);
  });
});
