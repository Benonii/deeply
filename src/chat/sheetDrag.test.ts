import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readDragVelocity, readReleaseVelocity, shouldCloseSheet } from './sheetDrag';

describe('shouldCloseSheet', () => {
  it('snaps back open after a short slow drag', () => {
    assert.equal(shouldCloseSheet(120, 0.1, 800), false);
  });

  it('closes after a slow drag past almost a third of the sheet', () => {
    assert.equal(shouldCloseSheet(260, 0.1, 800), true);
  });

  it('closes on a quick downward flick even when barely moved', () => {
    assert.equal(shouldCloseSheet(40, 0.9, 800), true);
  });

  it('stays open when the finger flicks back up at the end', () => {
    assert.equal(shouldCloseSheet(500, -0.9, 800), false);
  });
});

describe('readDragVelocity', () => {
  it('keeps the last velocity when no time passed', () => {
    assert.equal(readDragVelocity(0.3, 10, 0), 0.3);
  });

  it('leans toward the newest movement', () => {
    assert.equal(readDragVelocity(0, 20, 10), 1.2);
  });
});

describe('readReleaseVelocity', () => {
  it('keeps the flick speed when the finger lifts while moving', () => {
    assert.equal(readReleaseVelocity(0.9, 16), 0.9);
  });

  it('drops the speed when the finger rested before lifting', () => {
    assert.equal(readReleaseVelocity(0.9, 300), 0);
  });
});
