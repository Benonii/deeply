import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { findQuoteParts } from './quoteMarks';

import type { TextRun } from './types';

const buildRun = (text: string): TextRun => ({
  str: text,
  transform: [10, 0, 0, 10, 72, 700],
  width: text.length * 5,
  height: 10,
  hasEOL: true
});

describe('findQuoteParts', () => {
  it('marks only the quoted share of the first and last line', () => {
    const runs = [buildRun('We train on data'), buildRun('from ten clinics.')];
    assert.deepEqual(findQuoteParts(runs, 'on data from ten'), [
      { runIndex: 0, startShare: 9 / 16, endShare: 1 },
      { runIndex: 1, startShare: 0, endShare: 8 / 17 }
    ]);
  });

  it('finds words split by a hyphen at a line end and words with joined letters', () => {
    const runs = [buildRun('the ef\uFB01cient trans-'), buildRun('former model')];
    assert.deepEqual(
      findQuoteParts(runs, 'efficient transformer').map(({ runIndex }) => runIndex),
      [0, 1]
    );
  });

  it('marks nothing when the page does not hold the quote', () => {
    assert.deepEqual(findQuoteParts([buildRun('A short line')], 'something else entirely'), []);
    assert.deepEqual(findQuoteParts([buildRun('A short line')], '...'), []);
  });
});
