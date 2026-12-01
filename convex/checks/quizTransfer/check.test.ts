import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { secretStorageMap } from '../../lib/fixtures/secretStorageMap';
import { quizTransferCheck } from './check';
import { quizTransferExamples } from './examples';
import type { ModulePack } from '../../lib/courseSchema';

const check = (pack: ModulePack) => quizTransferCheck.run({ pack, map: secretStorageMap });

describe('check quiz-transfer', () => {
  it('passes quiz questions that bring their own scenario', async () => {
    const checkResult = await check(quizTransferExamples.passing);
    assert.equal(checkResult.pass, true);
    assert.deepEqual(checkResult.problems, []);
  });

  it('fails a question that retells the lesson’s own story', async () => {
    const checkResult = await check(quizTransferExamples.repeatsLessonStory);
    assert.equal(checkResult.pass, false);
    assert.equal(checkResult.problems.length, 1);
    assert.equal(checkResult.problems[0].where, 'slow-on-purpose/quiz 1');
    assert.match(checkResult.problems[0].message, /reuses the lesson's scenario: "service restarts night"/);
    assert.match(checkResult.fixNote, /test the same idea on a new scenario with different names, numbers and setting/);
  });

  it('fails a question that pastes the lesson’s code values', async () => {
    const checkResult = await check(quizTransferExamples.repeatsLessonCode);
    assert.equal(checkResult.pass, false);
    assert.match(checkResult.problems[0].message, /hashlib\.pbkdf2_hmac/);
    assert.match(checkResult.problems[0].message, /random_salt/);
  });

  it('fails a question that calls a function the lesson wrote', async () => {
    const checkResult = await check(quizTransferExamples.callsLessonFunction);
    assert.match(checkResult.problems[0].message, /stretch\(\)/);
  });

  it('passes a question that only calls the same library function', async () => {
    assert.equal((await check(quizTransferExamples.callsLibraryFunction)).pass, true);
  });
});
