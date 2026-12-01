import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { secretStorageMap } from '../../lib/fixtures/secretStorageMap';
import { quizPlacementCheck } from './check';
import { quizPlacementExamples } from './examples';
import type { ModulePack } from '../../lib/courseSchema';

const check = (pack: ModulePack) => quizPlacementCheck.run({ pack, map: secretStorageMap });

const readMessages = async (pack: ModulePack) => (await check(pack)).problems.map((problem) => problem.message);

describe('check quiz-placement', () => {
  it('passes a module whose quick checks sit right after the section each one tests', async () => {
    const checkResult = await check(quizPlacementExamples.passing);
    assert.deepEqual(checkResult.problems, []);
    assert.equal(checkResult.pass, true);
  });

  it('fails a module whose quick checks are all grouped in a closing section', async () => {
    const checkResult = await check(quizPlacementExamples.checksBunchedAtEnd);
    assert.equal(checkResult.pass, false);
    assert.deepEqual(
      checkResult.problems.map((problem) => problem.where),
      ['check-yourself/block 1']
    );
    assert.match(
      checkResult.problems[0].message,
      /all 2 quick checks sit in the last section of a module with 2 teaching sections/
    );
    assert.match(checkResult.fixNote, /right after the paragraphs that teach what it tests/);
    assert.match(checkResult.fixNote, /never group them in a closing section/);
  });

  it('fails a module whose quick checks all sit at the end of its last teaching section', async () => {
    const checkResult = await check(quizPlacementExamples.checksAtEndOfLastSection);
    assert.equal(checkResult.pass, false);
    assert.match(checkResult.problems[0].message, /all 2 quick checks sit in the last section/);
  });

  it('fails a quick check that asks about content taught after it', async () => {
    const messages = await readMessages(quizPlacementExamples.checkBeforeItsContent);
    assert.ok(messages.some((message) => /tests key-derivation, which no section before it teaches/.test(message)));
    assert.ok(
      messages.some((message) => /asks about HKDF, which the lesson only teaches after it, or never/.test(message))
    );
    assert.ok(!messages.some((message) => /sign-up service/.test(message)));
  });

  it('still catches a question about a term taught later when sections name no concepts', async () => {
    const pack: ModulePack = {
      ...quizPlacementExamples.checkBeforeItsContent,
      sections: quizPlacementExamples.checkBeforeItsContent.sections.map(
        ({ conceptIds: _conceptIds, ...section }) => section
      )
    };
    const messages = await readMessages(pack);
    assert.ok(messages.some((message) => /asks about HKDF/.test(message)));
    assert.ok(!messages.some((message) => /tests key-derivation/.test(message)));
  });

  it('lets a single quick check close the module', async () => {
    assert.equal((await check(quizPlacementExamples.oneCheckAtEnd)).pass, true);
  });

  it('leaves a module with no check blocks to the quiz-quality check', async () => {
    assert.equal((await check(quizPlacementExamples.withoutChecks)).pass, true);
  });
});
