import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildChapters } from './chapters';
import { halvePageRange, readPageRangeProblem, splitPageRange } from './pageRanges';
import { buildPageLines, findLargestText } from './pageText';

import type { TextRun } from './types';

const buildRun = (text: string, baseline: number, height = 10, hasEOL = false, slant = 0): TextRun => ({
  str: text,
  transform: [height, slant, slant, height, 72, baseline],
  width: 5 * text.length,
  height,
  hasEOL
});

describe('buildPageLines', () => {
  it('separates a raised or lowered character from the word before it', () => {
    const lines = buildPageLines([buildRun('about 10', 500), buildRun('20', 504, 7), buildRun(' steps', 500)]);
    assert.deepEqual(lines, ['about 10 20 steps']);
  });

  it('keeps a word whose letters have two sizes on one line together', () => {
    assert.deepEqual(buildPageLines([buildRun('I', 500, 12), buildRun('NTRODUCTION', 500, 9)]), ['INTRODUCTION']);
  });

  it('ends a line where the PDF does and drops empty ones', () => {
    const lines = buildPageLines([
      buildRun('First', 500, 10, true),
      buildRun('', 480, 0, true),
      buildRun('Second', 460)
    ]);
    assert.deepEqual(lines, ['First', 'Second']);
  });
});

describe('findLargestText', () => {
  it('reads a title over two lines and ignores larger text on its side', () => {
    const runs = [
      buildRun('Preprint 2024', 400, 20, false, 5),
      buildRun('How Harbours', 700, 17, true),
      buildRun('Predict Tides', 680, 17, true),
      buildRun('A. Author', 640, 10)
    ];
    assert.equal(findLargestText(runs), 'How Harbours Predict Tides');
  });
});

describe('buildChapters', () => {
  it('ends a chapter where the next one starts, sharing the page when it starts lower down', () => {
    const entries = [
      { title: 'Two', pageNumber: 9, startsAtTop: false },
      { title: 'One', pageNumber: 3, startsAtTop: true },
      { title: 'Three', pageNumber: 20, startsAtTop: true }
    ];
    assert.deepEqual(
      buildChapters(entries, 30).map(({ title, firstPage, lastPage }) => [title, firstPage, lastPage]),
      [
        ['One', 3, 9],
        ['Two', 9, 19],
        ['Three', 20, 30]
      ]
    );
  });
});

describe('page ranges', () => {
  it('splits and halves without losing a page', () => {
    assert.deepEqual(splitPageRange({ firstPage: 11, lastPage: 22 }, 5), [
      { firstPage: 11, lastPage: 15 },
      { firstPage: 16, lastPage: 20 },
      { firstPage: 21, lastPage: 22 }
    ]);
    assert.deepEqual(halvePageRange({ firstPage: 6, lastPage: 10 }), [
      { firstPage: 6, lastPage: 8 },
      { firstPage: 9, lastPage: 10 }
    ]);
  });

  it('explains a range that cannot be used', () => {
    assert.equal(readPageRangeProblem({ firstPage: 1, lastPage: 60 }, 200, 60), null);
    assert.match(readPageRangeProblem({ firstPage: 1, lastPage: 61 }, 200, 60) ?? '', /61 pages/);
    assert.match(readPageRangeProblem({ firstPage: 5, lastPage: 2 }, 200, 60) ?? '', /before the last/);
    assert.match(readPageRangeProblem({ firstPage: 1, lastPage: 201 }, 200, 60) ?? '', /between 1 and 200/);
    assert.match(readPageRangeProblem({ firstPage: Number.NaN, lastPage: 3 }, 200, 60) ?? '', /between 1 and 200/);
  });
});
