import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { codeLogicExamples } from './examples';
import { checkDiagram } from './names';
import { buildCompactLogicExample, formatLogicExample } from './prompt';

describe('the code logic example in the prompt', () => {
  it('keeps the first steps of the envelope logic and only arrows that belong to them', () => {
    const example = buildCompactLogicExample(codeLogicExamples.logic);
    assert.deepEqual(example.steps, codeLogicExamples.logic.steps.slice(0, 4));
    assert.ok(example.diagram?.messages.every((message) => message.step <= example.steps.length));
    assert.deepEqual(checkDiagram(example), []);
  });

  it('prints as JSON the writer can copy', () => {
    const example = buildCompactLogicExample(codeLogicExamples.logic);
    assert.deepEqual(JSON.parse(formatLogicExample(example)), example);
  });
});
