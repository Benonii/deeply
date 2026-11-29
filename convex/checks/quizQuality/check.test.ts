import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pythonGeneratorsMap } from '../../lib/fixtures/pythonGeneratorsMap';
import { quizQualityCheck } from './check';
import { quizQualityExamples } from './examples';
import type { ModulePack } from '../../lib/courseSchema';
import type { QuizDistractorVerdict } from '../submissionSchema';

const check = (pack: ModulePack, quizDistractors?: QuizDistractorVerdict[]) =>
  quizQualityCheck.run({ pack, map: pythonGeneratorsMap, submission: { quizDistractors } });

describe('check 7, quiz quality', () => {
  it('passes a tagged question with four distinct options and a good verdict', async () => {
    const checkResult = await check(quizQualityExamples.passing, quizQualityExamples.passingVerdicts);
    assert.equal(checkResult.pass, true);
    assert.deepEqual(checkResult.problems, []);
  });

  it('fails a repeated option', async () => {
    const checkResult = await check(quizQualityExamples.failingDuplicateOptions, quizQualityExamples.passingVerdicts);
    assert.equal(checkResult.pass, false);
    assert.match(checkResult.problems[0].message, /option "\[\]" appears twice/);
  });

  it('fails a question with only two options', async () => {
    const checkResult = await check(quizQualityExamples.failingTooFewOptions, quizQualityExamples.passingVerdicts);
    assert.equal(checkResult.pass, false);
    assert.match(checkResult.problems[0].message, /has 2 options, at least 3 needed/);
  });

  it('fails an untagged question', async () => {
    const untagged: ModulePack = {
      ...quizQualityExamples.passing,
      sections: quizQualityExamples.passing.sections.map((section) => ({
        ...section,
        blocks: section.blocks.map((block) => (block.type === 'check' ? { ...block, conceptId: undefined } : block))
      }))
    };
    const checkResult = await check(untagged, quizQualityExamples.passingVerdicts);
    assert.equal(checkResult.pass, false);
    assert.match(checkResult.problems[0].message, /tags no concept/);
  });

  it('fails when the wrong options are not real mistakes', async () => {
    const checkResult = await check(quizQualityExamples.passing, quizQualityExamples.failingVerdicts);
    assert.equal(checkResult.pass, false);
    assert.match(checkResult.fixNote, /replace them with the mistakes learners actually make/);
  });

  it('fails when no distractor verdict was submitted', async () => {
    const checkResult = await check(quizQualityExamples.passing, undefined);
    assert.equal(checkResult.pass, false);
    assert.match(checkResult.fixNote, /whether its wrong options are mistakes learners really make/);
  });
});
