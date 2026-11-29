import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pythonGeneratorsMap } from '../../lib/fixtures/pythonGeneratorsMap';
import { factsCitedCheck } from './check';
import { factsCitedExamples } from './examples';
import type { FactualSentence } from '../submissionSchema';
import type { ModulePack } from '../../lib/courseSchema';

const check = (pack: ModulePack, factualSentences?: FactualSentence[]) =>
  factsCitedCheck.run({ pack, map: pythonGeneratorsMap, submission: { factualSentences } });

describe('check 3, facts cited', () => {
  it('passes when every mark resolves and every flagged fact is supported', async () => {
    const checkResult = await check(factsCitedExamples.citedPack, factsCitedExamples.passing);
    assert.equal(checkResult.pass, true);
    assert.deepEqual(checkResult.problems, []);
  });

  it('fails a mark that is not a source in the concept map', async () => {
    const checkResult = await check(factsCitedExamples.unknownSourcePack, factsCitedExamples.passing);
    assert.equal(checkResult.pass, false);
    assert.match(checkResult.problems[0].message, /\[\^py-tutorial\] is not a source in the concept map/);
  });

  it('fails a factual sentence that carries no citation', async () => {
    const checkResult = await check(factsCitedExamples.uncitedPack, factsCitedExamples.failingUncited);
    assert.equal(checkResult.pass, false);
    assert.match(checkResult.fixNote, /states a fact with no \[\^source\] mark/);
  });

  it('fails when the agent says the source does not support the claim', async () => {
    const checkResult = await check(factsCitedExamples.citedPack, factsCitedExamples.failingUnsupported);
    assert.equal(checkResult.pass, false);
    assert.match(checkResult.problems[0].message, /the cited claim is unsupported/);
    assert.match(checkResult.fixNote, /returning members one at a time/);
  });

  it('fails a flagged sentence that is not in the lesson', async () => {
    const checkResult = await check(factsCitedExamples.citedPack, factsCitedExamples.failingNotInLesson);
    assert.equal(checkResult.pass, false);
    assert.match(checkResult.problems[0].message, /not in the lesson text/);
  });

  it('fails an empty list with a note that says to read it again', async () => {
    const checkResult = await check(factsCitedExamples.citedPack, []);
    assert.equal(checkResult.pass, false);
    assert.match(checkResult.fixNote, /only 0 sentences of this module were flagged as factual/);
  });

  it('fails when nothing was flagged', async () => {
    const checkResult = await check(factsCitedExamples.citedPack, undefined);
    assert.equal(checkResult.pass, false);
    assert.match(checkResult.fixNote, /flag every factual sentence/);
  });
});
