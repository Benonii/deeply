import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pythonGeneratorsMap } from '../../lib/fixtures/pythonGeneratorsMap';
import { teachingQualityCheck } from './check';
import { teachingQualityExamples } from './examples';
import type { TeachingScores } from '../submissionSchema';

const check = (teachingScores?: TeachingScores) =>
  teachingQualityCheck.run({
    pack: teachingQualityExamples.pack,
    map: pythonGeneratorsMap,
    submission: { teachingScores }
  });

describe('check 9, teaching quality', () => {
  it('reports nothing when every criterion scores 3 or more', async () => {
    const checkResult = await check(teachingQualityExamples.passing);
    assert.equal(checkResult.pass, true);
    assert.deepEqual(checkResult.problems, []);
  });

  it('flags a criterion below 3 without blocking the module', async () => {
    const checkResult = await check(teachingQualityExamples.flagging);
    assert.equal(checkResult.pass, true);
    assert.equal(checkResult.problems.length, 1);
    assert.match(checkResult.problems[0].message, /mistake addressed scores 2 of 5/);
    assert.match(checkResult.fixNote, /name the mistake learners make here/);
    assert.match(checkResult.fixNote, /judge's note: nothing names the mistake/);
  });

  it('says so when teaching quality was never judged', async () => {
    const checkResult = await check(undefined);
    assert.equal(checkResult.pass, true);
    assert.match(checkResult.problems[0].message, /teaching quality was not judged/);
  });
});
