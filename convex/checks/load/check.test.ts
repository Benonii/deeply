import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pythonGeneratorsMap } from '../../lib/fixtures/pythonGeneratorsMap';
import { loadCheck } from './check';
import { loadExamples } from './examples';
import { loadThresholds } from './thresholds';
import type { ModulePack } from '../../lib/courseSchema';

const check = (pack: ModulePack) => loadCheck.run({ pack, map: pythonGeneratorsMap });

describe('check 6, load', () => {
  it('passes a module of two concepts and short sections', async () => {
    const checkResult = await check(loadExamples.passing);
    assert.equal(checkResult.pass, true);
    assert.deepEqual(checkResult.problems, []);
  });

  it('fails a module that teaches four new concepts', async () => {
    const checkResult = await check(loadExamples.failingTooManyConcepts);
    assert.equal(checkResult.pass, false);
    assert.match(checkResult.problems[0].message, /teaches 4 new concepts, at most 3 allowed/);
    assert.match(checkResult.fixNote, /move the rest to their own module/);
  });

  it('fails a section over the word limit and names the count', async () => {
    const checkResult = await check(loadExamples.failingTooLongSection);
    assert.equal(checkResult.pass, false);
    assert.match(checkResult.problems[0].message, new RegExp(`the limit is ${loadThresholds.maxWordsPerSection}`));
    assert.match(checkResult.fixNote, /split it into two sections/);
  });
});
