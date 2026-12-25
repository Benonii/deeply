import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { answerKeysCheck } from '../checks/answerKeys/check';
import { quizRepeatsExamples } from '../checks/quizRepeats/examples';
import { quizTransferCheck } from '../checks/quizTransfer/check';
import { termOrderCheck } from '../checks/termOrder/check';
import { secretStorageMap } from './fixtures/secretStorageMap';
import { lintLessonV2 } from './lessonLint';
import { lintQuizLength } from './quizList';

import type { ModulePack, ModuleQuizQuestion } from './courseSchema';

const { noQuizList, passing, repeatsOwnCheck } = quizRepeatsExamples;

const [firstQuestion, secondQuestion] = passing.quiz ?? [];

const changeFirst = (change: Partial<ModuleQuizQuestion>): ModulePack => ({
  ...passing,
  quiz: [{ ...firstQuestion, ...change }, secondQuestion]
});

const lint = (pack: ModulePack) => lintLessonV2(pack, secretStorageMap);

describe('the quiz list of a module', () => {
  it('passes the lesson rules when every question is complete', () => {
    assert.deepEqual(lint(passing), []);
  });

  it('is refused when an id, a section, an answer or a concept is wrong', () => {
    assert.match(lint(changeFirst({ id: secondQuestion.id })).join(), /two quiz questions share this id/);
    assert.match(lint(changeFirst({ sectionId: 'nowhere' })).join(), /no section has the id nowhere/);
    assert.match(lint(changeFirst({ answer: 3 })).join(), /quiz cracking-rig: answer out of range/);
    assert.match(lint(changeFirst({ conceptId: undefined })).join(), /quiz cracking-rig: has no conceptId/);
    assert.match(lint(changeFirst({ conceptId: 'not-taught' })).join(), /unknown concept not-taught/);
    assert.match(lint(changeFirst({ q: 'What is a [[nonce]]?' })).join(), /\[\[nonce\]\] has no glossary entry/);
  });

  it('holds three to five questions, or two in a brief', () => {
    assert.match(lintQuizLength(noQuizList).join(), /no quiz list\. Add "quiz" .* with 3 to 5 questions .*"sectionId"/);
    assert.match(lintQuizLength(noQuizList, 'brief').join(), /no quiz list\. .* with exactly 2 questions/);
    assert.deepEqual(lintQuizLength(repeatsOwnCheck), []);
    assert.deepEqual(lintQuizLength(passing, 'brief'), []);
    assert.deepEqual(lintQuizLength(passing), ['a quiz has 3 to 5 questions, this one has 2']);
    assert.match(lintQuizLength(repeatsOwnCheck, 'brief').join(), /exactly 2 questions, this one has 3/);
  });

  it('is read by the checks for answers, copied scenarios and terms', async () => {
    const quizAnswers = [1, 2, 3].map((block) => ({ target: 'quiz' as const, block, chosen: 0 }));
    const answers = await answerKeysCheck.run({ pack: passing, map: secretStorageMap, submission: { quizAnswers } });
    assert.deepEqual(answers.problems, [
      { where: 'passwords-to-keys/quiz two-labels', message: 'quiz 4 was not answered' }
    ]);
    const copied = changeFirst({
      q: "What does hashlib.pbkdf2_hmac('sha256', password, random_salt, 600_000) return?"
    });
    const transfer = await quizTransferCheck.run({ pack: copied, map: secretStorageMap });
    assert.equal(transfer.problems[0].where, 'passwords-to-keys/quiz cracking-rig');
    const terms = await termOrderCheck.run({
      pack: changeFirst({ q: 'What does the ECDH step add?' }),
      map: secretStorageMap
    });
    assert.equal(terms.problems[0].where, 'passwords-to-keys/quiz cracking-rig');
  });
});
