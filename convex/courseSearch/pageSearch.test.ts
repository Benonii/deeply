import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { listPageHits } from './pageSearch';

import type { CourseRowHit } from './types';

function makeHit(kind: CourseRowHit['kind'], link?: string): CourseRowHit {
  return { kind, courseId: 'indexes', courseTitle: 'Indexes', courseChatId: null, title: kind, snippet: '', link };
}

describe('listPageHits', () => {
  it('keeps only linked hits inside a course', () => {
    const hits = [makeHit('course', '/chat/one'), makeHit('section', '/chat/one?module=2'), makeHit('term')];
    assert.deepEqual(
      listPageHits(hits).map((hit) => hit.kind),
      ['section']
    );
  });
});
