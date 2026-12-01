import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { secretStorageMap } from '../../lib/fixtures/secretStorageMap';
import { quizPlacementCheck } from './check';
import { quizPlacementExamples } from './examples';
import type { ModulePack } from '../../lib/courseSchema';

const check = (pack: ModulePack) => quizPlacementCheck.run({ pack, map: secretStorageMap });

describe('check quiz-placement', () => {
  it('passes a module whose check blocks all sit after the teaching', async () => {
    const checkResult = await check(quizPlacementExamples.passing);
    assert.equal(checkResult.pass, true);
    assert.deepEqual(checkResult.problems, []);
  });

  it('fails a quiz prompt that shows before the section it asks about', async () => {
    const checkResult = await check(quizPlacementExamples.quizBeforeContent);
    assert.equal(checkResult.pass, false);
    const messages = checkResult.problems.map((problem) => problem.message);
    assert.match(messages[0], /quiz prompt shows at the first check block, slow-on-purpose\/block 3/);
    assert.match(messages[0], /teaching blocks follow it, from one-secret-many-keys\/block 1/);
    assert.ok(
      messages.some((message) => /tests key-derivation, which no section before the quiz prompt teaches/.test(message))
    );
    assert.ok(
      messages.some((message) => /asks about HKDF, which the lesson only teaches after the quiz prompt/.test(message))
    );
    assert.match(checkResult.fixNote, /move every check block to the end of the last section/);
  });

  it('still catches a question about a term taught later when sections name no concepts', async () => {
    const pack: ModulePack = {
      ...quizPlacementExamples.withoutSectionConcepts,
      sections: quizPlacementExamples.quizBeforeContent.sections.map(
        ({ conceptIds: _conceptIds, ...section }) => section
      )
    };
    const messages = (await check(pack)).problems.map((problem) => problem.message);
    assert.ok(messages.some((message) => /asks about HKDF/.test(message)));
    assert.ok(!messages.some((message) => /tests key-derivation/.test(message)));
  });

  it('leaves a module with no check blocks to the quiz-quality check', async () => {
    assert.equal((await check(quizPlacementExamples.withoutChecks)).pass, true);
  });

  it('lets an explain-back follow the quiz', async () => {
    const lastSection = quizPlacementExamples.passing.sections.at(-1);
    assert.equal(lastSection?.blocks.at(-1)?.type, 'explainback');
    assert.equal((await check(quizPlacementExamples.passing)).pass, true);
  });
});
