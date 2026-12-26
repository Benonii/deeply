import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { checkTranscript, hasTranscriptProblems } from './transcriptCheck';

const PAGE_LINES = [
  '3 Results on the harbour data',
  'The tide model was trained on eleven years of harbour readings and tested on the twelfth. It pre-',
  'dicted the evening peak within four centimetres on most days, but missed storms that arrived',
  'from the north. We repeated the run with three different random seeds and saw the same pattern.',
  'Station Readings Error Baseline',
  'Northgate 41250 3.82 7.15',
  'Millpond 38904 4.07 6.93',
  'Lowquay 40117 3.95 8.21',
  'The gain over the baseline shrinks when the training window is shorter than five years, which',
  'suggests that the model needs to see several full cycles before the slow drift becomes visible.'
];

const PROSE_ABOVE =
  'The tide model was trained on eleven years of harbour readings and tested on the twelfth. It predicted the evening peak within four centimetres on most days, but missed storms that arrived from the north. We repeated the run with three different random seeds and saw the same pattern.';

const TABLE = `| Station | Readings | Error | Baseline |
| --- | --- | --- | --- |
| Northgate | 41,250 | 3.82 | 7.15 |
| Millpond | 38,904 | 4.07 | 6.93 |
| Lowquay | 40,117 | 3.95 | 8.21 |`;

const PROSE_BELOW =
  'The gain over the baseline shrinks when the training window is shorter than five years, which suggests that the model needs to see several full cycles before the slow drift becomes visible.';

const buildCopy = (...parts: string[]) => ['## 3 Results on the harbour data', ...parts].join('\n\n');

describe('checkTranscript', () => {
  it('accepts an exact copy with its table, joined words and a described figure', () => {
    const figure =
      '[Figure: Figure 4 | A line chart of 1999 to 2010 with tide height on the vertical axis and storms marked in red.]';
    const problems = checkTranscript(PAGE_LINES, buildCopy(PROSE_ABOVE, TABLE, figure, PROSE_BELOW));
    assert.equal(hasTranscriptProblems(problems), false, JSON.stringify(problems));
  });

  it('accepts a table that the copy reads column by column', () => {
    const columns =
      'Station Northgate Millpond Lowquay\nReadings 41250 38904 40117\nError 3.82 4.07 3.95\nBaseline 7.15 6.93 8.21';
    const problems = checkTranscript(PAGE_LINES, buildCopy(PROSE_ABOVE, columns, PROSE_BELOW));
    assert.equal(hasTranscriptProblems(problems), false, JSON.stringify(problems));
  });

  it('names a paragraph the copy left out', () => {
    const { droppedPassages } = checkTranscript(PAGE_LINES, buildCopy(PROSE_ABOVE, TABLE));
    assert.equal(droppedPassages.length, 1);
    assert.match(droppedPassages[0], /training window is shorter than five years/);
  });

  it('names a sentence the copy made up', () => {
    const invented =
      'This makes the model the most accurate method published so far for predicting tides in European harbours.';
    const problems = checkTranscript(PAGE_LINES, buildCopy(PROSE_ABOVE, invented, TABLE, PROSE_BELOW));
    assert.equal(problems.inventedPassages.length, 1);
    assert.match(problems.inventedPassages[0], /most accurate method published/);
  });

  it('names a number the copy misread in a table', () => {
    const problems = checkTranscript(PAGE_LINES, buildCopy(PROSE_ABOVE, TABLE.replace('4.07', '4.01'), PROSE_BELOW));
    assert.deepEqual(problems.inventedNumbers, ['4.01']);
  });

  it('accepts an equation written in LaTeX', () => {
    const lines = [...PAGE_LINES, 'score = softmax(QK T / √ d k )V, with d k = 64 in every layer of the model'];
    const equation =
      '$\\text{score} = \\text{softmax}(\\frac{QK^T}{\\sqrt{d_k}})V$, with $d_k = 64$ in every layer of the model';
    const problems = checkTranscript(lines, buildCopy(PROSE_ABOVE, TABLE, PROSE_BELOW, equation));
    assert.equal(hasTranscriptProblems(problems), false, JSON.stringify(problems));
  });
});
