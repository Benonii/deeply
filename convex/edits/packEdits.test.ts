import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { listQuickChecks } from '../checks/moduleText';
import { quizRepeatsExamples } from '../checks/quizRepeats/examples';
import { iteratorProtocolModule, writingGeneratorsModule } from '../lib/fixtures/pythonGeneratorsModules';
import { listChangedQuestionIds } from './answers';
import { fixCodeSample } from './blockEdits';
import { listNewFixNotes } from './checkProblems';
import { describeEditedSections } from './editText';
import { decideUndo, hashPack, pushPreviousPack } from './history';
import { fixQuizQuestion } from './questionEdits';
import { addExample, rewriteSection } from './sectionEdits';
import { addTerm } from './termEdits';

import type { CheckResult } from '../checks/types';
import type { ModulePack } from '../lib/courseSchema';
import type { PackEditBuild } from './types';

const openRunningOut = { pack: iteratorProtocolModule, sectionId: 'running-out' };

const reason = 'The learner found this confusing.';

function expectBuilt(build: PackEditBuild) {
  if (build.kind !== 'built') throw new Error(`Expected a built edit, got ${build.problem}`);
  return build;
}

function expectRefused(build: PackEditBuild): string {
  if (build.kind !== 'refused') throw new Error('Expected a refused edit');
  return build.problem;
}

function findSectionBlocks(pack: ModulePack, sectionId: string) {
  return pack.sections.find((section) => section.id === sectionId)?.blocks ?? [];
}

function buildCheckResult(fields: Partial<CheckResult>): CheckResult {
  return {
    checkId: 'code-runs',
    version: '1',
    mode: 'on',
    pass: false,
    problems: [],
    fixNote: '',
    ...fields
  };
}

describe('rewrite_section', () => {
  it('replaces the open section and keeps the quiz question and explain-back it is told to keep', () => {
    const build = expectBuilt(
      rewriteSection(openRunningOut, {
        blocks: [
          { type: 'p', text: 'An iterator reports the end of its stream by raising an exception from next().' },
          { type: 'keep', block: 2 },
          { type: 'keep', block: 3 }
        ],
        reason
      })
    );
    const blocks = findSectionBlocks(build.pack, 'running-out');
    assert.deepEqual(
      blocks.map((block) => block.type),
      ['p', 'check', 'explainback']
    );
    const change = build.change;
    assert.equal(change.kind, 'section');
    assert.match(
      change.kind === 'section' ? (change.before[0]?.text ?? '') : '',
      /has no length and no way to peek ahead/
    );
    assert.match(change.kind === 'section' ? (change.after[0]?.text ?? '') : '', /reports the end of its stream/);
    assert.deepEqual(change.location, { moduleId: 'iterator-protocol', sectionId: 'running-out', blockIndex: 0 });
    assert.deepEqual(
      findSectionBlocks(build.pack, 'two-calls'),
      findSectionBlocks(iteratorProtocolModule, 'two-calls')
    );
  });

  it('refuses a rewrite that would drop a quiz question, and lists the blocks to keep', () => {
    const problem = expectRefused(
      rewriteSection(openRunningOut, { blocks: [{ type: 'p', text: 'Short version.' }], reason })
    );
    assert.match(problem, /Keep block 2 \(check\), block 3 \(explainback\)/);
    assert.match(problem, /block 1 \(p\): An iterator has no length/);
  });

  it('rewrites an explain-back in place and keeps its concept', () => {
    const original = findSectionBlocks(iteratorProtocolModule, 'running-out')[2];
    const build = expectBuilt(
      rewriteSection(openRunningOut, {
        blocks: [
          { type: 'keep', block: 1 },
          { type: 'keep', block: 2 },
          {
            type: 'explainback',
            block: 3,
            prompt: 'Say what next() does once the stream is used up.',
            rubric: ['It raises StopIteration.', 'Later calls raise it again.']
          }
        ],
        reason
      })
    );
    const explainBack = findSectionBlocks(build.pack, 'running-out')[2];
    assert.equal(explainBack?.type, 'explainback');
    if (explainBack?.type !== 'explainback' || original?.type !== 'explainback') return;
    assert.equal(explainBack.prompt, 'Say what next() does once the stream is used up.');
    assert.deepEqual(explainBack.rubric, ['It raises StopIteration.', 'Later calls raise it again.']);
    assert.equal(explainBack.conceptId, original.conceptId);
    const change = build.change;
    assert.match(change.kind === 'section' ? (change.after[2]?.text ?? '') : '', /once the stream is used up/);
    assert.equal(change.location.blockIndex, 2);
  });

  it('keeps the rubric when only the explain-back prompt changes', () => {
    const original = findSectionBlocks(iteratorProtocolModule, 'running-out')[2];
    const build = expectBuilt(
      rewriteSection(openRunningOut, {
        blocks: [
          { type: 'keep', block: 1 },
          { type: 'keep', block: 2 },
          { type: 'explainback', block: 3, prompt: 'Explain how an iterator signals its end.' }
        ],
        reason
      })
    );
    const explainBack = findSectionBlocks(build.pack, 'running-out')[2];
    if (explainBack?.type !== 'explainback' || original?.type !== 'explainback') throw new Error('No explain-back');
    assert.deepEqual(explainBack.rubric, original.rubric);
  });

  it('refuses an explain-back rewrite that points at a block that is not an explain-back', () => {
    const problem = expectRefused(
      rewriteSection(openRunningOut, {
        blocks: [
          { type: 'keep', block: 1 },
          { type: 'explainback', block: 2, prompt: 'Explain it.' },
          { type: 'keep', block: 3 }
        ],
        reason
      })
    );
    assert.match(problem, /Block 2 is a check, not an explain-back/);
  });

  it('refuses a section that is not in the open module', () => {
    const problem = expectRefused(
      rewriteSection(openRunningOut, { section: 'closures', blocks: [{ type: 'p', text: 'Text.' }], reason })
    );
    assert.match(problem, /no section "closures".*"two-calls" \(Two calls, not one\)/);
  });
});

describe('add_example', () => {
  it('adds the example after the last teaching block of the open section', () => {
    const build = expectBuilt(
      addExample(openRunningOut, {
        blocks: [{ type: 'p', text: 'For example, a file object stops at its last line and stays stopped.' }],
        reason
      })
    );
    assert.deepEqual(
      findSectionBlocks(build.pack, 'running-out').map((block) => block.type),
      ['p', 'p', 'check', 'explainback']
    );
    const change = build.change;
    assert.equal(change.kind, 'example');
    if (change.kind !== 'example') return;
    assert.deepEqual(change.blocks, [
      { type: 'p', text: 'For example, a file object stops at its last line and stays stopped.' }
    ]);
    assert.match(change.previousText ?? '', /^An iterator has no length/);
    assert.equal(change.location.blockIndex, 1);
  });

  it('adds the example where it is told to and refuses a block that is not there', () => {
    const build = expectBuilt(
      addExample(
        { pack: iteratorProtocolModule, sectionId: 'two-calls' },
        { afterBlock: 1, blocks: [{ type: 'p', text: 'A range works the same way.' }], reason }
      )
    );
    assert.equal(findSectionBlocks(build.pack, 'two-calls')[1]?.type, 'p');
    const problem = expectRefused(
      addExample(openRunningOut, { afterBlock: 9, blocks: [{ type: 'p', text: 'Text.' }], reason })
    );
    assert.match(problem, /there is no block 9/);
  });
});

describe('fix_code_sample', () => {
  it('replaces the code and its output and keeps it runnable', () => {
    const build = expectBuilt(
      fixCodeSample(
        { pack: writingGeneratorsModule, sectionId: null },
        { sample: 1, code: 'print(1)', expectedOutput: '1\n', reason }
      )
    );
    const [code] = findSectionBlocks(build.pack, 'yield-suspends').filter((block) => block.type === 'code');
    assert.equal(code?.type === 'code' && code.code, 'print(1)');
    assert.equal(code?.type === 'code' && code.runnable, 'python');
    const change = build.change;
    assert.equal(change.kind === 'code' && change.after.code, 'print(1)');
    assert.equal(change.kind === 'code' && change.after.expectedOutput, '1\n');
    assert.notEqual(change.kind === 'code' && change.before.code, 'print(1)');
  });

  it('fixes only the language version it is asked to fix', () => {
    const bilingual: ModulePack = {
      ...iteratorProtocolModule,
      sections: [
        {
          id: 'samples',
          title: 'Samples',
          blocks: [
            {
              type: 'code',
              lang: 'python',
              runnable: 'python',
              code: 'print(1)',
              expectedOutput: '1\n',
              variants: [{ lang: 'typescript', runnable: 'typescript', code: 'console.log(2);', expectedOutput: '2\n' }]
            }
          ]
        }
      ]
    };
    const build = expectBuilt(
      fixCodeSample(
        { pack: bilingual, sectionId: null },
        { language: 'ts', code: 'console.log(1);', expectedOutput: '1\n', reason }
      )
    );
    const [code] = findSectionBlocks(build.pack, 'samples');
    assert.equal(code?.type === 'code' && code.code, 'print(1)');
    assert.equal(code?.type === 'code' && code.variants?.[0].code, 'console.log(1);');
    assert.equal(code?.type === 'code' && code.variants?.[0].runnable, 'typescript');
    assert.equal(build.change.kind === 'code' && build.change.before.lang, 'typescript');
    assert.equal(build.change.kind === 'code' && build.change.after.expectedOutput, '1\n');
    const problem = expectRefused(
      fixCodeSample({ pack: bilingual, sectionId: null }, { language: 'sql', code: 'SELECT 1;', reason })
    );
    assert.match(problem, /has no sql version\. It ships in python, typescript\./);
  });

  it('asks for a number when the module has several samples', () => {
    const problem = expectRefused(
      fixCodeSample({ pack: writingGeneratorsModule, sectionId: null }, { code: 'print(1)', reason })
    );
    assert.match(problem, /1\. .*\n2\. /);
  });
});

describe('fix_quiz_question', () => {
  it('rewrites one question and stores the right option counted from zero', () => {
    const build = expectBuilt(
      fixQuizQuestion(openRunningOut, {
        question: 1,
        currentWording: 'You call list(walker) on a cursor',
        prompt: 'What does list(walker) return once walker is exhausted?',
        options: ['[]', '[10, 20, 30]'],
        correctOption: 1,
        explanation: 'An exhausted cursor raises StopIteration at once, so list() returns what it has: nothing.',
        reason
      })
    );
    const check = findSectionBlocks(build.pack, 'running-out')[1];
    assert.equal(check?.type === 'check' && check.answer, 0);
    assert.deepEqual(build.change.kind === 'quiz' && build.change.after, {
      question: 'What does list(walker) return once walker is exhausted?',
      options: ['[]', '[10, 20, 30]'],
      answer: 0,
      explanation: 'An exhausted cursor raises StopIteration at once, so list() returns what it has: nothing.'
    });
    assert.deepEqual(build.change.location, { moduleId: 'iterator-protocol', sectionId: 'running-out', blockIndex: 1 });
    assert.equal(check?.type === 'check' && check.conceptId, 'iterator');
  });

  it('refuses an option number past the options and a question that is not there', () => {
    const input = {
      currentWording: 'You call list(walker)',
      prompt: 'Q?',
      options: ['first', 'second'],
      correctOption: 3,
      explanation: 'Because.',
      reason
    };
    assert.match(expectRefused(fixQuizQuestion(openRunningOut, { ...input, question: 1 })), /3, but there are 2/);
    assert.match(expectRefused(fixQuizQuestion(openRunningOut, { ...input, question: 4 })), /no question 4/);
  });

  it('refuses when the number points at a different question than the one quoted', () => {
    const problem = expectRefused(
      fixQuizQuestion(openRunningOut, {
        question: 1,
        currentWording: 'What is the dot product',
        prompt: 'Q?',
        options: ['first', 'second'],
        correctOption: 1,
        explanation: 'Because.',
        reason
      })
    );
    assert.match(problem, /does not start with "What is the dot product"[\s\S]*1\. You call list\(walker\)/);
  });
});

describe('fix_quiz_question in a module with its own quiz list', () => {
  const { noQuizList, passing } = quizRepeatsExamples;
  const open = { pack: passing, sectionId: null };
  const [firstQuestion, secondQuestion] = passing.quiz ?? [];
  const fix = {
    question: 1,
    currentWording: firstQuestion.q.slice(0, 40),
    prompt: 'Which change makes every guess slower?',
    options: ['Repeating the hash', 'Sorting the rows'],
    correctOption: 1,
    explanation: 'Each repeat adds to the price of one guess.',
    reason
  };

  it('changes the quiz question and leaves the lesson and the other questions alone', () => {
    const build = expectBuilt(fixQuizQuestion(open, { ...fix, place: 'quiz' }));
    assert.deepEqual(build.pack.sections, passing.sections);
    assert.deepEqual(build.pack.quiz, [
      { ...firstQuestion, q: fix.prompt, options: fix.options, answer: 0, explain: fix.explanation },
      secondQuestion
    ]);
    assert.equal(build.change.where, `${passing.title} · quiz question 1`);
    assert.deepEqual(build.change.location, {
      moduleId: passing.id,
      sectionId: firstQuestion.sectionId,
      blockIndex: null,
      isInQuiz: true
    });
    assert.equal(describeEditedSections(build.pack, build.change), '');
    assert.deepEqual(listChangedQuestionIds(passing, build.pack), [`${passing.id}/${firstQuestion.id}`]);
  });

  it('finds the question by its wording when the place is left out', () => {
    assert.equal(expectBuilt(fixQuizQuestion(open, fix)).change.location.isInQuiz, true);
    const [quickCheck] = listQuickChecks(passing);
    const build = expectBuilt(fixQuizQuestion(open, { ...fix, currentWording: quickCheck.question.slice(0, 40) }));
    assert.equal(build.change.where, `${passing.title} · quick check 1`);
    assert.deepEqual(build.pack.quiz, passing.quiz);
  });

  it('refuses the wrong place and lists both kinds of question', () => {
    const problem = expectRefused(fixQuizQuestion(open, { ...fix, place: 'lesson' }));
    assert.match(problem, /place "lesson"\):\n1\. [\s\S]*place "quiz"\):\n1\. A cracking rig/);
  });

  it('asks for the place when both questions carry the quoted words', () => {
    const [quickCheck] = listQuickChecks(passing);
    const copied = fixQuizQuestion(open, { ...fix, place: 'quiz', prompt: quickCheck.question });
    const wording = { ...fix, currentWording: quickCheck.question.slice(0, 40) };
    assert.match(
      expectRefused(fixQuizQuestion({ pack: expectBuilt(copied).pack, sectionId: null }, wording)),
      /Set place to "lesson" or/
    );
  });

  it('ignores the place in a module whose quiz is its quick checks', () => {
    const [quickCheck] = listQuickChecks(noQuizList);
    const wording = { ...fix, place: 'quiz' as const, currentWording: quickCheck.question.slice(0, 40) };
    const build = expectBuilt(fixQuizQuestion({ pack: noQuizList, sectionId: null }, wording));
    assert.equal(build.change.where, `${noQuizList.title} · quiz question 1`);
    assert.equal(build.pack.quiz, undefined);
  });
});

describe('add_term', () => {
  const modules = [iteratorProtocolModule, writingGeneratorsModule];

  it('adds the entry to the first module that uses the word and marks that first use', () => {
    const build = expectBuilt(
      addTerm(modules, { term: 'cursor', definition: 'The object that remembers where a loop is in a stream.', reason })
    );
    assert.equal(build.pack.id, 'iterator-protocol');
    assert.deepEqual(build.pack.glossary?.at(-1), {
      id: 'cursor',
      term: 'cursor',
      definition: 'The object that remembers where a loop is in a stream.'
    });
    const [first] = findSectionBlocks(build.pack, 'two-calls');
    assert.match(first?.type === 'p' ? first.text : '', /separate \[\[cursor\|cursor\]\] object/);
    const change = build.change;
    assert.equal(change.kind, 'term');
    if (change.kind !== 'term') return;
    assert.equal(change.firstUse.termText, 'cursor');
    assert.match(change.firstUse.textBefore, /separate $/);
    assert.match(change.firstUse.textAfter, /^ object/);
    assert.deepEqual(change.location, { moduleId: 'iterator-protocol', sectionId: 'two-calls', blockIndex: 0 });
  });

  it('refuses a word already in the glossary or one the course never uses', () => {
    const known = { term: 'Iterator', definition: 'Something that walks a stream.', reason };
    assert.match(expectRefused(addTerm(modules, known)), /already has "iterator"/);
    const unused = { term: 'monad', definition: 'A word this course never says.', reason };
    assert.match(expectRefused(addTerm(modules, unused)), /No module uses "monad"/);
  });
});

describe('which saved answers an edit keeps', () => {
  it('keeps answers to questions whose id and wording are unchanged and drops the rest', () => {
    const unchanged = expectBuilt(
      fixCodeSample({ pack: writingGeneratorsModule, sectionId: null }, { sample: 1, code: 'print(1)', reason })
    );
    assert.deepEqual(listChangedQuestionIds(writingGeneratorsModule, unchanged.pack), []);
    const reworded = expectBuilt(
      fixQuizQuestion(openRunningOut, {
        question: 1,
        currentWording: 'you call LIST(walker)',
        prompt: 'What comes back?',
        options: ['[]', 'None'],
        correctOption: 1,
        explanation: 'Nothing is left.',
        reason
      })
    );
    assert.deepEqual(listChangedQuestionIds(iteratorProtocolModule, reworded.pack), [
      'iterator-protocol/running-out/1'
    ]);
  });

  it('drops answers to a question whose id moved because a block was added above it', () => {
    const added = expectBuilt(addExample(openRunningOut, { blocks: [{ type: 'p', text: 'Example.' }], reason }));
    assert.deepEqual(listChangedQuestionIds(iteratorProtocolModule, added.pack), ['iterator-protocol/running-out/1']);
  });

  it('keeps answers to the quick checks when a module gets a quiz list, and drops those of a reworded quiz question', () => {
    const { noQuizList, passing } = quizRepeatsExamples;
    assert.deepEqual(listChangedQuestionIds(noQuizList, passing), []);
    const [firstQuestion, ...otherQuestions] = passing.quiz ?? [];
    const reworded = { ...passing, quiz: [{ ...firstQuestion, options: ['One', 'Two'] }, ...otherQuestions] };
    assert.deepEqual(listChangedQuestionIds(passing, reworded), [`${passing.id}/${firstQuestion.id}`]);
  });
});

describe('the check notes an edit gets back', () => {
  it('reports only problems the edit added, not ones the module already had', () => {
    const known = { where: 's/block 2', message: 'code block 1 prints "1", expectedOutput says "2"' };
    const added = { where: 's/block 4', message: 'code block 2 fails in the browser: NameError' };
    const baseline = { checkResults: [buildCheckResult({ problems: [known] })], lintProblems: ['old rule'] };
    const edited = {
      checkResults: [buildCheckResult({ problems: [known, added], fixNote: 'whole note' })],
      lintProblems: ['old rule', 'new rule']
    };
    assert.deepEqual(listNewFixNotes(edited, baseline), [
      'lesson rule: new rule',
      'code-runs: s/block 4: code block 2 fails in the browser: NameError'
    ]);
    assert.deepEqual(listNewFixNotes(baseline, baseline), []);
    assert.deepEqual(listNewFixNotes(edited, null), [
      'lesson rule: old rule',
      'lesson rule: new rule',
      'code-runs: whole note'
    ]);
  });

  it('treats a problem the module already had as known after blocks above it moved', () => {
    const placement = (checkBlock: number, following: number) => ({
      checkId: 'quiz-placement' as const,
      problems: [
        {
          where: `tokens/block ${checkBlock}`,
          message: `the quiz prompt shows at the first check block, tokens/block ${checkBlock}, and ${following} teaching blocks follow it`
        }
      ]
    });
    const baseline = { checkResults: [buildCheckResult(placement(11, 14))], lintProblems: [] };
    const edited = { checkResults: [buildCheckResult(placement(12, 11))], lintProblems: [] };
    assert.deepEqual(listNewFixNotes(edited, baseline), []);
  });

  it('treats a problem about a question as known after the question was reworded', () => {
    const placement = (question: string) => ({
      checkId: 'quiz-placement' as const,
      problems: [
        { where: 'matrices/block 12', message: `"${question}" tests matrix-multiplication, which no section teaches` }
      ]
    });
    const baseline = { checkResults: [buildCheckResult(placement('A matrix of token vectors…'))], lintProblems: [] };
    const edited = { checkResults: [buildCheckResult(placement('A 4-row, 3-column matrix…'))], lintProblems: [] };
    assert.deepEqual(listNewFixNotes(edited, baseline), []);
  });

  it('ignores shadow checks', () => {
    const shadow = buildCheckResult({ mode: 'shadow', problems: [{ where: 'x', message: 'y' }] });
    assert.deepEqual(listNewFixNotes({ checkResults: [shadow], lintProblems: [] }, null), []);
  });
});

describe('the undo history', () => {
  it('keeps the last five packs, newest first', () => {
    let previousPacks: unknown[] = [];
    for (const version of [1, 2, 3, 4, 5, 6, 7]) previousPacks = pushPreviousPack(previousPacks, { version });
    assert.deepEqual(previousPacks, [{ version: 7 }, { version: 6 }, { version: 5 }, { version: 4 }, { version: 3 }]);
  });

  it('hashes packs the same whatever their key order', () => {
    assert.equal(
      hashPack({ id: 'first', sections: [{ title: 'one', kicker: 'two' }] }),
      hashPack({ sections: [{ kicker: 'two', title: 'one' }], id: 'first' })
    );
    assert.notEqual(hashPack({ id: 'first' }), hashPack({ id: 'second' }));
  });

  it('allows undo only for the newest edit whose pack is still the stored one', () => {
    const ready = { status: 'saved' as const, packHash: 'h1', currentPackHash: 'h1', hasNewerSavedEdit: false };
    assert.deepEqual(decideUndo({ ...ready, previousPackCount: 1 }), { kind: 'ready' });
    assert.equal(decideUndo({ ...ready, previousPackCount: 1, status: 'undone' }).kind, 'done');
    assert.match(
      JSON.stringify(decideUndo({ ...ready, previousPackCount: 1, hasNewerSavedEdit: true })),
      /Undo that one first/
    );
    assert.match(
      JSON.stringify(decideUndo({ ...ready, previousPackCount: 1, currentPackHash: 'h2' })),
      /changed since/
    );
    assert.match(JSON.stringify(decideUndo({ ...ready, previousPackCount: 0 })), /too old/);
  });
});
