import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { checkQuizRepeats } from '../checks/quizRepeats/check';
import { CHECK_REGISTRY } from '../checks/registry';
import { pythonGeneratorsMap } from '../lib/fixtures/pythonGeneratorsMap';
import { iteratorProtocolModule, writingGeneratorsModule } from '../lib/fixtures/pythonGeneratorsModules';
import { CODE_LOGIC_RULE, codeLogicPrompt } from '../checks/codeLogic/prompt';
import { codeRunsPrompt } from '../checks/codeRuns/prompt';
import { readableNamesRule } from '../checks/readableNames/prompt';
import { fakeModule } from '../generate/fake';
import { MODULE_RULES, MODULE_SHAPE, modulePrompt } from '../generate/prompts';
import { lintModule } from '../lib/courseSchema';
import { lintQuizLength } from '../lib/quizList';
import { QUIZ_LIST_RULE, QUIZ_PLACEMENT_RULE, QUIZ_TRANSFER_RULE, TAUGHT_BEFORE_USE_RULE } from '../lib/writingRules';
import { buildModuleBrief, listGlossaryTerms } from './moduleBrief';

const firstPlan = pythonGeneratorsMap.modules[0];
const secondPlan = pythonGeneratorsMap.modules[1];
const earlierModules = [{ plan: firstPlan, pack: iteratorProtocolModule }];

describe('the agent-stage checks', () => {
  it('each ship the prompt the writing brief hands over', () => {
    const missing = CHECK_REGISTRY.filter(
      (registration) => registration.check.stage === 'agent' && registration.check.prompt === undefined
    ).map((registration) => registration.check.checkId);
    assert.deepEqual(missing, []);
  });
});

describe('the writing brief', () => {
  it('names the objective, the concepts to teach and the quotes behind them', () => {
    const brief = buildModuleBrief({ map: pythonGeneratorsMap, plan: secondPlan, earlierModules });
    assert.match(brief, /module writing-generators \(2 of 2\)/);
    assert.match(brief, /Objective: write a generator that streams a file line by line/);
    assert.match(brief, /### generator-function — generator function \(core\)/);
    assert.match(brief, /claim: "A function which returns a generator object\."/);
    assert.match(brief, /Needs first: iterator, function-call/);
  });

  it('lists the terms earlier modules taught, with the module to link back to', () => {
    const brief = buildModuleBrief({ map: pythonGeneratorsMap, plan: secondPlan, earlierModules });
    assert.match(brief, /- \[\[stopiteration\]\] StopIteration: .*\(taughtIn: iterator-protocol\)/);
  });

  it('warns the writer off concepts a later module teaches', () => {
    const brief = buildModuleBrief({ map: pythonGeneratorsMap, plan: firstPlan, earlierModules: [] });
    assert.match(brief, /Never name these, a later module teaches them: generator function, lazy evaluation/);
    assert.match(brief, /Assumed known, never taught: function call/);
  });

  it('carries the pack schema, the submission schema and every agent check', () => {
    const brief = buildModuleBrief({ map: pythonGeneratorsMap, plan: firstPlan, earlierModules: [] });
    assert.match(brief, /"const":"explainback"/);
    assert.match(brief, /"coldReaderWords"/);
    for (const registration of CHECK_REGISTRY.filter((candidate) => candidate.check.stage === 'agent'))
      assert.match(brief, new RegExp(`### ${registration.check.checkId} \\(version `));
  });
});

describe('the quiz list', () => {
  it('is asked for in the brief, with its length, its rules and its check', () => {
    const brief = buildModuleBrief({ map: pythonGeneratorsMap, plan: secondPlan, earlierModules });
    assert.match(brief, /The quiz list has 3 to 5 questions/);
    assert.ok(brief.includes(QUIZ_LIST_RULE));
    assert.match(brief, /need no answer from you: .*quiz-repeats/);
    assert.match(brief, /"required":\["id","n",[^\]]*"quiz"/);
    const shortBrief = buildModuleBrief({ map: pythonGeneratorsMap, plan: secondPlan, earlierModules, size: 'brief' });
    assert.match(shortBrief, /The quiz list has exactly 2 questions/);
    assert.doesNotMatch(shortBrief, /quiz list has 3/);
  });

  it('is asked of the server writer in the same words', () => {
    assert.ok(MODULE_RULES.includes(QUIZ_LIST_RULE));
    assert.match(MODULE_SHAPE, /"quiz": QuizQuestion\[\]/);
  });

  it('is part of the fake module, which passes the same rules', () => {
    const outline = { id: 'fixture', title: 'Fixture', kicker: '', summary: '', minutes: 20, plan: '', files: [] };
    const pack = fakeModule(outline, 1);
    assert.deepEqual([...lintModule(pack, new Set()), ...lintQuizLength(pack)], []);
    assert.equal(checkQuizRepeats(pack, [{ ...pack, id: 'twin' }]).pass, true);
  });
});

describe('the runnable code rules', () => {
  it('tell the writer which runtime runs the samples and that a failing sample never publishes', () => {
    const brief = buildModuleBrief({ map: pythonGeneratorsMap, plan: firstPlan, earlierModules: [] });
    assert.ok(brief.includes(codeRunsPrompt));
    assert.match(codeRunsPrompt, /Pyodide 314\.0\.8/);
    assert.match(codeRunsPrompt, /keeps the module out of the course/);
  });
});

describe('the code logic rules', () => {
  it('reach the writer through the brief and the generator prompt', () => {
    const brief = buildModuleBrief({ map: pythonGeneratorsMap, plan: firstPlan, earlierModules: [] });
    const generatorPrompt = modulePrompt({
      courseTitle: 'Secret storage, Deeply',
      topic: 'secret storage',
      kind: 'concept',
      outline: {
        id: 'envelope',
        title: 'Envelope encryption',
        kicker: 'One key per row',
        summary: '',
        minutes: 30,
        plan: ''
      },
      moduleNumber: 1,
      allModules: []
    });
    assert.ok(brief.includes(codeLogicPrompt));
    assert.ok(generatorPrompt.includes(codeLogicPrompt));
    assert.ok(MODULE_RULES.includes(CODE_LOGIC_RULE));
    assert.match(CODE_LOGIC_RULE, /16 lines or more/);
  });

  it('show a cut-down example and say that fix notes come back', () => {
    assert.match(codeLogicPrompt, /"identifier":"<module>"/);
    assert.match(codeLogicPrompt, /"calls":"decrypt"/);
    assert.match(codeLogicPrompt, /fix notes come back/);
    assert.doesNotMatch(codeLogicPrompt, /\u2014/);
  });
});

describe('the readable names rule', () => {
  it('reaches the writer through the brief and the generator prompt', () => {
    const brief = buildModuleBrief({ map: pythonGeneratorsMap, plan: firstPlan, earlierModules: [] });
    assert.ok(brief.includes(readableNamesRule));
    assert.ok(MODULE_RULES.includes(readableNamesRule));
    assert.match(readableNamesRule, /not ct, enc_key, out and err/);
  });
});

describe('the quiz and term rules', () => {
  it('tell the writer to quiz at the end, on new scenarios, with every term taught before use', () => {
    const brief = buildModuleBrief({ map: pythonGeneratorsMap, plan: firstPlan, earlierModules: [] });
    for (const rule of [QUIZ_PLACEMENT_RULE, QUIZ_TRANSFER_RULE, TAUGHT_BEFORE_USE_RULE])
      assert.ok(brief.includes(rule));
    assert.ok(MODULE_RULES.includes(QUIZ_PLACEMENT_RULE));
    assert.ok(MODULE_RULES.includes(QUIZ_TRANSFER_RULE));
    assert.doesNotMatch(MODULE_RULES, /spread through the module/);
  });

  it('names every server-side check the writer does not answer', () => {
    const brief = buildModuleBrief({ map: pythonGeneratorsMap, plan: firstPlan, earlierModules: [] });
    assert.match(brief, /need no answer from you: [^\n]*term-order[^\n]*quiz-placement, quiz-transfer/);
  });
});

describe('the earlier glossary', () => {
  it('stamps every term with the module that taught it', () => {
    const terms = listGlossaryTerms([
      { plan: firstPlan, pack: iteratorProtocolModule },
      { plan: secondPlan, pack: writingGeneratorsModule }
    ]);
    assert.equal(terms.length, 6);
    assert.deepEqual(
      terms.filter((term) => term.id === 'yield').map((term) => term.taughtIn),
      ['writing-generators']
    );
  });
});
