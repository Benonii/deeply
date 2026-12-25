import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { secretStorageMap } from '../../lib/fixtures/secretStorageMap';
import { listQuickChecks } from '../moduleText';
import { runChecks } from '../runner';
import { CheckRequest } from '../validators';
import { checkQuizRepeats } from './check';
import { quizRepeatsExamples } from './examples';
import { leaveOutRepeats } from './leaveOut';

import type { Block, ModulePack, ModuleQuizQuestion } from '../../lib/courseSchema';

const { cannotLoseRepeat, noQuizList, otherModuleQuiz, passing, repeatsOwnCheck } = quizRepeatsExamples;

const { newHashingQuestion } = quizRepeatsExamples;

const isSameQuestion = (first: [string, string[]], second: [string, string[]]) => {
  const [question, options] = first;
  const [section] = noQuizList.sections;
  const quickCheck: Block = { type: 'check', q: question, options, answer: 0, explain: '' };
  const lesson = { ...noQuizList, sections: [{ ...section, blocks: [quickCheck] }] };
  const quiz: ModuleQuizQuestion[] = [{ ...newHashingQuestion, q: second[0], options: second[1], answer: 0 }];
  return !checkQuizRepeats({ ...lesson, quiz }, []).pass;
};

const runOnlyRepeats = async (pack: ModulePack, otherModules: ModulePack[]) => {
  const run = await runChecks({ pack, map: secretStorageMap, otherModules }, { stages: ['code'] });
  return run.results.find((checkResult) => checkResult.checkId === 'quiz-repeats');
};

describe('check quiz-repeats', () => {
  it('passes a quiz that asks its own questions about the same ideas', () => {
    assert.deepEqual(checkQuizRepeats(passing, []), { pass: true, problems: [], fixNote: '' });
  });

  it('refuses a reworded quick check and names both questions', () => {
    const outcome = checkQuizRepeats(repeatsOwnCheck, []);
    assert.deepEqual(outcome.problems, [
      {
        where: 'passwords-to-keys/quiz leaked-table',
        message: 'repeats quick check 1 in module "From passwords to keys" (93% of the words are the same)'
      }
    ]);
    const [headline, quizLine, checkLine, advice] = outcome.fixNote.split('\n');
    assert.match(headline, /^Quiz question 3 repeats quick check 1 in module "From passwords to keys" \(93%/);
    assert.match(quizLine, /^Quiz: "A sign-up service stores sha256\(email \+ password\) for every customer/);
    assert.match(checkLine, /^Quick check: "A sign-up service stores sha256\(email \+ password\) for each customer/);
    assert.match(advice, /a question with a different answer\. The same situation is fine/);
  });

  it('compares with the other modules of the course, in both directions', () => {
    const quizFirst = checkQuizRepeats(otherModuleQuiz, [noQuizList]);
    assert.match(quizFirst.problems[0].message, /repeats quick check 1 in module "From passwords to keys"/);
    const checkLater = checkQuizRepeats(noQuizList, [otherModuleQuiz]);
    assert.equal(checkLater.problems[0].where, 'slow-on-purpose/quiz 1');
    assert.match(checkLater.fixNote, /^Quick check 1 repeats quiz question 1 in module/);
  });

  it('never compares two quick checks with each other', () => {
    const twin = { ...noQuizList, id: 'twin' };
    assert.equal(checkQuizRepeats({ ...noQuizList, quiz: passing.quiz }, [twin]).pass, true);
  });

  it('compares very short questions by their text and their answers', () => {
    const prints = 'What does this print?';
    assert.equal(isSameQuestion([prints, ['3 3 3', '0 1 2']], [prints, ['a c b', 'a b c']]), false);
    assert.equal(isSameQuestion([prints, ['0 1 2', '1 1 1']], [prints, ['2 1 0', '0 0 0']]), false);
    assert.equal(isSameQuestion([prints, ['3 3 3', '0 1 2']], [prints, ['0 1 2', '3 3 3']]), true);
    assert.equal(isSameQuestion([prints, ['3 3 3', '0 1 2']], [prints, ['3 3 3', 'nothing']]), true);
  });

  it('refuses a quick check that is copied behind a new story', () => {
    const question = 'What does calling next() on an exhausted iterator do?';
    const story =
      'Priya maintains a nightly billing script that reads invoices from a supplier feed, one row at a time, and logs every total.';
    const options = ['Raises StopIteration', 'Returns None'];
    assert.equal(isSameQuestion([question, options], [`${story} ${question}`, options]), true);
    assert.equal(isSameQuestion([question, options], [`${story} When should the script stop?`, options]), false);
  });

  it('allows a new question about the same situation', () => {
    const situation = 'A mutation creates an invoice, schedules a payment reminder for tomorrow, and then throws.';
    const reminder = `${situation} What happens to the reminder?`;
    const reminderOptions = ['It never exists, the mutation undoes it', 'It runs tomorrow'];
    const fix = `${situation} Which change lets the invoice survive?`;
    assert.equal(isSameQuestion([reminder, reminderOptions], [fix, ['Catching the error', 'Waiting a day']]), false);
    assert.equal(isSameQuestion([reminder, reminderOptions], [fix, reminderOptions]), true);
    const nextWeek = reminder.replace('tomorrow', 'next week');
    assert.equal(isSameQuestion([reminder, reminderOptions], [nextWeek, ['It is gone', 'It is sent']]), true);
  });

  it('refuses a reworded question that keeps its answer', () => {
    const service = 'A sign-up service stores sha256(email + password) for each customer, and a table of rows leaks.';
    const answers = ['Each guess costs almost nothing', 'The table is small'];
    const quickCheck: [string, string[]] = [`${service} What makes those passwords quick to recover?`, answers];
    assert.equal(isSameQuestion(quickCheck, [`${service} Why can a thief crack them so easily?`, answers]), true);
  });

  it('compares questions written in another script', () => {
    const daily: [string, string[]] = ['ይህ ፕሮግራም በቀን ስንት ጊዜ ይሠራል?', ['አንድ', 'ሁለት']];
    assert.equal(isSameQuestion(daily, [daily[0], ['ሁለት', 'አንድ']]), true);
    assert.equal(isSameQuestion(daily, ['የትኛው ቁልፍ መረጃውን ይከፍታል?', ['የግል ቁልፍ', 'የሕዝብ ቁልፍ']]), false);
  });

  it('runs only when a module of the course has a quiz list', async () => {
    assert.equal(await runOnlyRepeats(noQuizList, [{ ...noQuizList, id: 'twin' }]), undefined);
    assert.equal((await runOnlyRepeats(passing, []))?.pass, true);
    assert.equal((await runOnlyRepeats(noQuizList, [otherModuleQuiz]))?.pass, false);
  });

  it('needs the other modules in the check request', () => {
    const request = { pack: noQuizList, map: secretStorageMap };
    assert.equal(CheckRequest.safeParse(request).success, false);
    const parsed = CheckRequest.parse({ ...request, otherModules: [otherModuleQuiz] });
    assert.equal(parsed.otherModules[0].quiz?.length, 1);
  });
});

describe('leaving out repeated questions', () => {
  it('drops the repeated quiz question and keeps the rest of the module', () => {
    const trimmed = leaveOutRepeats(repeatsOwnCheck, []);
    assert.deepEqual(trimmed?.pack, passing);
    assert.match(trimmed?.leftOut.join() ?? '', /^quiz question 3 "A sign-up service/);
    assert.equal(checkQuizRepeats(repeatsOwnCheck, []).shouldBlockPublishing, undefined);
  });

  it('drops a quick check that repeats the quiz of another module', () => {
    const trimmed = leaveOutRepeats(passing, [otherModuleQuiz]);
    assert.deepEqual(trimmed && listQuickChecks(trimmed.pack).map((quickCheck) => quickCheck.conceptId), [
      'key-derivation'
    ]);
    assert.equal(trimmed?.pack.quiz?.length, 2);
  });

  it('blocks the module when fewer than two questions would be left', () => {
    assert.equal(leaveOutRepeats(cannotLoseRepeat, []), null);
    assert.equal(checkQuizRepeats(cannotLoseRepeat, []).shouldBlockPublishing, true);
    assert.equal(leaveOutRepeats(noQuizList, [otherModuleQuiz]), null);
  });

  it('blocks the module when a section would be left empty', () => {
    const [firstSection, ...otherSections] = passing.sections;
    const quickChecks = firstSection.blocks.filter((block) => block.type === 'check');
    const onlyCheck = { ...passing, sections: [{ ...firstSection, blocks: quickChecks }, ...otherSections] };
    assert.equal(leaveOutRepeats(onlyCheck, [otherModuleQuiz]), null);
  });

  it('changes nothing when no question repeats', () => {
    assert.deepEqual(leaveOutRepeats(passing, []), { pack: passing, leftOut: [] });
  });
});
