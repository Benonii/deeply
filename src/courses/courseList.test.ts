import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  filterCourseEntries,
  formatUpdatedTime,
  listCourseEntries,
  readCourseGroup,
  readCourseSort,
  readCourseSubtitle,
  searchCourseEntries,
  sortCourseEntries,
  splitSnippet
} from './courseList';

import type { Id } from '../../convex/_generated/dataModel';
import type { ChatCourseState, ChatListRow } from '../../convex/lib/types';

interface RowOptions {
  updatedAt: number;
  parentChatId?: string;
  course?: ChatCourseState | null;
}

function makeCourse(conceptsPassed: number, conceptCount: number, moduleCount = 4): ChatCourseState {
  return {
    kind: 'generated',
    status: { kind: 'ready' },
    modules: { total: moduleCount, ready: moduleCount, conceptCount },
    conceptsPassed,
    accent: null
  };
}

function makeRow(title: string, { updatedAt, parentChatId, course }: RowOptions): ChatListRow {
  return {
    id: title as Id<'chats'>,
    title,
    courseId: course === null ? null : title,
    requestId: null,
    parentChatId: (parentChatId ?? null) as Id<'chats'> | null,
    updatedAt,
    course: course === undefined ? makeCourse(0, 10) : course
  };
}

const databases = makeRow('How databases store data', { updatedAt: 100, course: makeCourse(4, 10) });
const indexes = makeRow('Indexes and range scans', { updatedAt: 900, parentChatId: 'How databases store data' });
const quaternions = makeRow('Quaternions', { updatedAt: 300, course: makeCourse(10, 10) });
const compilers = makeRow('Compilers from scratch', { updatedAt: 200 });
const plainChat = makeRow('Weekend plans', { updatedAt: 950, course: null });
const rows = [plainChat, indexes, databases, quaternions, compilers];

describe('listCourseEntries', () => {
  it('keeps courses only and nests sub-courses under their parent', () => {
    const entries = listCourseEntries(rows);
    assert.deepEqual(
      entries.map((entry) => [entry.row.title, entry.subCourses.map((subCourse) => subCourse.title)]),
      [
        ['How databases store data', ['Indexes and range scans']],
        ['Quaternions', []],
        ['Compilers from scratch', []]
      ]
    );
  });

  it('lists a sub-course on its own when its parent is gone', () => {
    const orphan = makeRow('Orphan', { updatedAt: 10, parentChatId: 'deleted' });
    assert.deepEqual(
      listCourseEntries([orphan]).map((entry) => entry.row.title),
      ['Orphan']
    );
  });
});

describe('sortCourseEntries', () => {
  const entries = listCourseEntries(rows);

  it('sorts by the latest update of a course or any of its sub-courses', () => {
    assert.deepEqual(
      sortCourseEntries(entries, 'opened').map((entry) => entry.row.title),
      ['How databases store data', 'Quaternions', 'Compilers from scratch']
    );
  });

  it('sorts by progress, highest first', () => {
    assert.deepEqual(
      sortCourseEntries(entries, 'progress').map((entry) => entry.row.title),
      ['Quaternions', 'How databases store data', 'Compilers from scratch']
    );
  });

  it('sorts by name', () => {
    assert.deepEqual(
      sortCourseEntries(entries, 'name').map((entry) => entry.row.title),
      ['Compilers from scratch', 'How databases store data', 'Quaternions']
    );
  });
});

describe('searchCourseEntries', () => {
  const entries = listCourseEntries(rows);

  it('keeps a parent when only its sub-course matches and shows just that sub-course', () => {
    const [shown] = searchCourseEntries(entries, '  RANGE ');
    assert.equal(shown?.row.title, 'How databases store data');
    assert.deepEqual(
      shown?.visibleSubCourses.map((subCourse) => subCourse.title),
      ['Indexes and range scans']
    );
    assert.equal(shown?.hasSubCourseMatch, true);
  });

  it('shows every sub-course when the parent title matches', () => {
    const [shown] = searchCourseEntries(entries, 'databases');
    assert.equal(shown?.visibleSubCourses.length, 1);
    assert.equal(shown?.hasSubCourseMatch, false);
  });

  it('returns nothing when no title matches', () => {
    assert.deepEqual(searchCourseEntries(entries, 'kubernetes'), []);
  });
});

describe('filterCourseEntries', () => {
  const entries = listCourseEntries(rows);

  it('splits courses into in progress, not started and finished', () => {
    assert.deepEqual(
      filterCourseEntries(entries, 'started').map((entry) => entry.row.title),
      ['How databases store data']
    );
    assert.deepEqual(
      filterCourseEntries(entries, 'fresh').map((entry) => entry.row.title),
      ['Compilers from scratch']
    );
    assert.deepEqual(
      filterCourseEntries(entries, 'finished').map((entry) => entry.row.title),
      ['Quaternions']
    );
  });

  it('counts a course that is still building as in progress', () => {
    const building = makeRow('Building', {
      updatedAt: 1,
      course: { ...makeCourse(0, 0), status: { kind: 'building', stage: 'researching', stepsDone: ['queued'] } }
    });
    assert.equal(readCourseGroup(building), 'started');
  });
});

describe('readCourseSubtitle', () => {
  it('names modules and sub-courses for a ready course', () => {
    assert.equal(readCourseSubtitle(databases, 1), '4 modules, 1 sub-course');
  });

  it('shows module progress while modules are being written', () => {
    const writing = makeRow('Writing', {
      updatedAt: 1,
      course: {
        ...makeCourse(0, 0),
        status: { kind: 'building', stage: 'writing', stepsDone: ['queued', 'researching', 'mapping'] },
        modules: { total: 6, ready: 2, conceptCount: 0 }
      }
    });
    assert.equal(readCourseSubtitle(writing, 0), 'Writing, 2 of 6 modules');
  });

  it('gives the reason when a build failed', () => {
    const failed = makeRow('Failed', {
      updatedAt: 1,
      course: { ...makeCourse(0, 0), status: { kind: 'failed', reason: 'Research stopped early' } }
    });
    assert.equal(readCourseSubtitle(failed, 0), 'Build failed: Research stopped early');
  });
});

describe('formatUpdatedTime', () => {
  const now = Date.UTC(2026, 11, 14, 12);

  it('uses minutes, hours and days for recent updates', () => {
    assert.equal(formatUpdatedTime(now - 5 * 60_000, now), '5 minutes ago');
    assert.equal(formatUpdatedTime(now - 3 * 3_600_000, now), '3 hours ago');
    assert.equal(formatUpdatedTime(now - 86_400_000, now), 'yesterday');
  });

  it('falls back to a short date after a month', () => {
    assert.equal(formatUpdatedTime(Date.UTC(2026, 9, 2, 12), now), 'Oct 2');
  });
});

describe('splitSnippet', () => {
  it('marks every searched word, ignoring case', () => {
    assert.deepEqual(splitSnippet('A B-tree index keeps keys sorted.', 'Index keys'), [
      { text: 'A B-tree ', isMatch: false },
      { text: 'index', isMatch: true },
      { text: ' keeps ', isMatch: false },
      { text: 'keys', isMatch: true },
      { text: ' sorted.', isMatch: false }
    ]);
  });

  it('treats regex characters in the search as plain text', () => {
    assert.deepEqual(splitSnippet('Use a+b here', 'a+b'), [
      { text: 'Use ', isMatch: false },
      { text: 'a+b', isMatch: true },
      { text: ' here', isMatch: false }
    ]);
  });
});

describe('readCourseSort', () => {
  it('keeps a known sort and falls back to last opened for anything else', () => {
    assert.equal(readCourseSort('progress'), 'progress');
    assert.equal(readCourseSort('newest'), 'opened');
  });
});
