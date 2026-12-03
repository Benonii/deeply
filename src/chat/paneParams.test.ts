import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { canShowPane, formatPaneModuleParameter, isCardForChat } from './paneParams';
import { isCourseReady } from './paneParams';
import { readAdjacentModuleIndex, readCourseLinkTarget, readPaneModuleValue } from './paneParams';
import { readExpandedModulePath, resolvePaneModuleIndex } from './paneParams';

import type { ChatListRow } from '../../convex/lib/types';
import type { PaneModuleEntry } from '../types';

const modules: PaneModuleEntry[] = [
  { id: 'building-lists', status: 'ready' },
  { id: 'beyond-lists', status: 'ready' },
  { id: 'generators', status: 'failed' }
];

const readyRow = {
  id: 'chat-1',
  title: 'Python list comprehensions',
  courseId: 'python-list-comprehensions',
  requestId: 'request-1',
  updatedAt: 1,
  course: { kind: 'generated', status: { kind: 'ready' }, modules: null, conceptsPassed: 0, accent: null }
} as unknown as ChatListRow;

describe('readPaneModuleValue', () => {
  it('keeps the module from ?m and treats an empty or missing value as a closed pane', () => {
    assert.equal(readPaneModuleValue('2'), '2');
    assert.equal(readPaneModuleValue(' beyond-lists '), 'beyond-lists');
    assert.equal(readPaneModuleValue(''), null);
    assert.equal(readPaneModuleValue('  '), null);
    assert.equal(readPaneModuleValue(null), null);
  });
});

describe('resolvePaneModuleIndex', () => {
  it('maps a 1-based module number to its position', () => {
    assert.equal(resolvePaneModuleIndex(modules, '1'), 0);
    assert.equal(resolvePaneModuleIndex(modules, '3'), 2);
  });

  it('maps a module id to its position', () => {
    assert.equal(resolvePaneModuleIndex(modules, 'beyond-lists'), 1);
  });

  it('falls back to the first ready module for a number out of range or an unknown id', () => {
    assert.equal(resolvePaneModuleIndex(modules, '0'), 0);
    assert.equal(resolvePaneModuleIndex(modules, '9'), 0);
    assert.equal(resolvePaneModuleIndex(modules, 'nope'), 0);
    const writingFirst: PaneModuleEntry[] = [{ id: 'a', status: 'writing' }, ...modules];
    assert.equal(resolvePaneModuleIndex(writingFirst, 'nope'), 1);
  });

  it('has nothing to show for a course without modules', () => {
    assert.equal(resolvePaneModuleIndex([], '1'), null);
  });

  it('round-trips through the param it writes', () => {
    for (const index of [0, 1, 2]) {
      assert.equal(resolvePaneModuleIndex(modules, formatPaneModuleParameter(index)), index);
    }
  });
});

describe('readAdjacentModuleIndex', () => {
  it('steps within the course and stops at both ends', () => {
    assert.equal(readAdjacentModuleIndex(3, 0, -1), null);
    assert.equal(readAdjacentModuleIndex(3, 0, 1), 1);
    assert.equal(readAdjacentModuleIndex(3, 2, 1), null);
    assert.equal(readAdjacentModuleIndex(3, 2, -1), 1);
  });
});

describe('readExpandedModulePath', () => {
  it('points at the module in the expanded course view', () => {
    assert.equal(readExpandedModulePath('/g/python', 'beyond-lists'), '/g/python/m/beyond-lists');
    assert.equal(readExpandedModulePath('/g/how-convex-works', 'a b'), '/g/how-convex-works/m/a%20b');
  });
});

describe('readCourseLinkTarget', () => {
  it('turns a module link of this course into a module to open in the pane', () => {
    assert.deepEqual(readCourseLinkTarget('/g/python', '/g/python/m/beyond-lists'), { moduleId: 'beyond-lists' });
    assert.deepEqual(readCourseLinkTarget('/g/how-convex-works', '/g/how-convex-works/m/m2/'), { moduleId: 'm2' });
  });

  it('marks other pages of the course and leaves other links alone', () => {
    assert.equal(readCourseLinkTarget('/g/python', '/g/python/p/challenges'), 'course');
    assert.equal(readCourseLinkTarget('/g/python', '/g/python'), 'course');
    assert.equal(readCourseLinkTarget('/g/python', '/g/python-two/m/a'), null);
    assert.equal(readCourseLinkTarget('/g/python', '/account'), null);
  });
});

describe('isCourseReady', () => {
  it('is true only for a chat whose course is ready', () => {
    assert.equal(isCourseReady(readyRow), true);
    assert.equal(isCourseReady(undefined), false);
    const building = {
      ...readyRow,
      course: { ...readyRow.course, status: { kind: 'building', stage: 'writing', stepsDone: [] } }
    } as ChatListRow;
    assert.equal(isCourseReady(building), false);
    assert.equal(isCourseReady({ ...readyRow, courseId: null, course: null }), false);
  });
});

describe('canShowPane', () => {
  it('holds the pane open while the chat list loads, so the layout does not jump when it arrives', () => {
    assert.equal(canShowPane({ row: undefined, isRowLoading: true }), true);
    assert.equal(canShowPane({ row: readyRow, isRowLoading: false }), true);
  });

  it('keeps the pane closed for a missing chat or a course that is not ready', () => {
    assert.equal(canShowPane({ row: undefined, isRowLoading: false }), false);
    assert.equal(canShowPane({ row: { ...readyRow, courseId: null, course: null }, isRowLoading: false }), false);
  });
});

describe('isCardForChat', () => {
  it('matches the card of the request or course this chat holds', () => {
    assert.equal(isCardForChat({ requestId: 'request-1', href: null }, readyRow), true);
    assert.equal(isCardForChat({ requestId: null, href: '/g/python-list-comprehensions' }, readyRow), true);
    assert.equal(isCardForChat({ requestId: 'request-2', href: '/g/other' }, readyRow), false);
    assert.equal(isCardForChat({ requestId: null, href: null }, { ...readyRow, requestId: null }), false);
  });
});
