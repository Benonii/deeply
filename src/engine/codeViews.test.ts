import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { codeLogicExamples } from '../../convex/checks/codeLogic/examples';
import { ENVELOPE_PYTHON_SAMPLE } from '../../convex/lib/fixtures/envelopeSamples';
import { chooseCodeView, listCodeLineRows, listCodeViews } from './codeViews';
import { findNextStep, mapLinesToSteps } from './codeViews';
import { findNextListedStep, findPreviousListedStep } from './codeViews';

const { logic, typescriptSample } = codeLogicExamples;
const pythonLineCount = ENVELOPE_PYTHON_SAMPLE.split('\n').length;
const typescriptLineCount = typescriptSample.split('\n').length;

const logicWithoutDiagram = { ...logic, diagram: undefined };
const chooseFor = (blockLogic: typeof logic | undefined, rememberedView: string | null) =>
  chooseCodeView({ views: listCodeViews(blockLogic), rememberedView, logic: blockLogic });

describe('the default code view', () => {
  it('opens a block with a diagram of three or more arrows in the Diagram view', () => {
    assert.deepEqual(listCodeViews(logic), ['logic', 'diagram', 'code']);
    assert.equal(chooseFor(logic, null), 'diagram');
  });

  it('opens a block with logic but no diagram in the Logic view', () => {
    assert.deepEqual(listCodeViews(logicWithoutDiagram), ['logic', 'code']);
    assert.equal(chooseFor(logicWithoutDiagram, null), 'logic');
  });

  it('opens a block whose diagram has fewer than three arrows in the Logic view', () => {
    const diagram =
      logic.diagram === undefined ? undefined : { ...logic.diagram, messages: logic.diagram.messages.slice(0, 2) };
    assert.equal(chooseFor({ ...logic, diagram }, null), 'logic');
  });

  it('opens a block without logic in the Code view', () => {
    assert.equal(chooseFor(undefined, null), 'code');
  });

  it('reopens the view the learner picked earlier in the course', () => {
    assert.equal(chooseFor(logic, 'code'), 'code');
    assert.equal(chooseFor(logicWithoutDiagram, 'logic'), 'logic');
  });

  it('ignores a remembered view the block does not have', () => {
    assert.equal(chooseFor(undefined, 'logic'), 'code');
    assert.equal(chooseFor(logicWithoutDiagram, 'diagram'), 'logic');
  });
});

describe('moving between the steps a diagram shows', () => {
  it('skips steps that have no arrows', () => {
    assert.equal(findNextListedStep([2, 3, 4, 5], 2), 3);
    assert.equal(findNextListedStep([2, 3, 4, 5], 5), null);
    assert.equal(findPreviousListedStep([2, 3, 4, 5], 2), null);
    assert.equal(findPreviousListedStep([2, 4], 4), 2);
  });
});

describe('mapping code lines to steps', () => {
  it('gives each Python line the step that covers it', () => {
    const lineSteps = mapLinesToSteps(logic.steps, 'python', pythonLineCount);
    assert.equal(lineSteps[0], 0);
    assert.equal(lineSteps[15], null);
    assert.equal(lineSteps[32], 2);
    assert.equal(lineSteps[37], 2);
    assert.equal(lineSteps[49], 5);
  });

  it('reads the ranges of the language that is shown', () => {
    const lineSteps = mapLinesToSteps(logic.steps, 'ts', typescriptLineCount);
    assert.equal(lineSteps[42], 2);
    assert.equal(lineSteps[32], 1);
  });

  it('leaves lines past the end of a range unmapped instead of failing', () => {
    const lineSteps = mapLinesToSteps(logic.steps, 'python', 20);
    assert.equal(lineSteps.length, 20);
    assert.equal(lineSteps[19], 1);
  });

  it('folds a skippable step into one row and keeps every other line', () => {
    const lineSteps = mapLinesToSteps(logic.steps, 'python', pythonLineCount);
    const rows = listCodeLineRows(lineSteps, new Set([0]));
    assert.deepEqual(rows[0], { kind: 'fold', step: 0, first: 1, last: 15 });
    assert.deepEqual(rows[1], { kind: 'line', number: 16, step: null });
    assert.equal(rows.length, pythonLineCount - 14);
  });
});

describe('moving between steps', () => {
  it('starts at the first step that cannot be skipped', () => {
    assert.equal(findNextStep(logic.steps, null), 1);
  });

  it('stops after the last step', () => {
    assert.equal(findNextStep(logic.steps, logic.steps.length - 1), null);
  });
});
