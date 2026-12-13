import assert from 'node:assert/strict';
import { test } from 'node:test';

import { COURSE_MIN_WIDTH, DOCK_MIN_WIDTH, clampDockWidth, readStoredDockWidth } from './dockWidth';

test('a dragged chat width stays between the chat minimum and the course minimum', () => {
  assert.equal(clampDockWidth(500, 1200), 500);
  assert.equal(clampDockWidth(100, 1200), DOCK_MIN_WIDTH);
  assert.equal(clampDockWidth(1100, 1200), 1200 - COURSE_MIN_WIDTH);
});

test('a split too narrow for both keeps the chat at its minimum', () => {
  assert.equal(clampDockWidth(600, 600), DOCK_MIN_WIDTH);
});

test('only a stored width at or above the minimum is restored', () => {
  assert.equal(readStoredDockWidth('412.6'), 413);
  assert.equal(readStoredDockWidth(null), null);
  assert.equal(readStoredDockWidth('abc'), null);
  assert.equal(readStoredDockWidth('100'), null);
});
