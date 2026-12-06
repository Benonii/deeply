import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { codeLogicExamples } from '../../convex/checks/codeLogic/examples';
import { ENVELOPE_PYTHON_SAMPLE } from '../../convex/lib/fixtures/envelopeSamples';
import { chooseCodeView, listCodeLineRows, listCodeViews } from './codeViews';
import { findNextStep, mapLinesToSteps } from './codeViews';

const { logic, typescriptSample } = codeLogicExamples;
const pythonLineCount = ENVELOPE_PYTHON_SAMPLE.split('\n').length;
const typescriptLineCount = typescriptSample.split('\n').length;

describe('the default code view', () => {
  it('opens a block with logic in the Logic view', () => {
    assert.equal(chooseCodeView({ views: listCodeViews(logic), rememberedView: null }), 'logic');
  });

  it('opens a block without logic in the Code view', () => {
    assert.equal(chooseCodeView({ views: listCodeViews(undefined), rememberedView: null }), 'code');
  });

  it('reopens the view the learner picked earlier in the course', () => {
    assert.equal(chooseCodeView({ views: listCodeViews(logic), rememberedView: 'code' }), 'code');
  });

  it('ignores a remembered view the block does not have', () => {
    assert.equal(chooseCodeView({ views: listCodeViews(undefined), rememberedView: 'logic' }), 'code');
    assert.equal(chooseCodeView({ views: listCodeViews(logic), rememberedView: 'diagram' }), 'logic');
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
