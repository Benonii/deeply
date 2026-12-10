import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { codeLogicExamples } from '../../convex/checks/codeLogic/examples';
import { ENVELOPE_PYTHON_SAMPLE } from '../../convex/lib/fixtures/envelopeSamples';
import { listMessageCodeTabs, listPartyCodeTabs } from './codeDrawerTabs';
import { findShownDiagramStep, listDiagramSteps } from './codeSequence';

import type { CodeDiagram } from '../../convex/lib/types';
import type { CodeDiagramSource } from '../types';

const { logic, typescriptSample } = codeLogicExamples;
const diagram = logic.diagram as CodeDiagram;
const pythonSource: CodeDiagramSource = { logic, diagram, language: 'python', code: ENVELOPE_PYTHON_SAMPLE };
const typescriptSource: CodeDiagramSource = { logic, diagram, language: 'typescript', code: typescriptSample };

const findParty = (id: string) => {
  const party = diagram.parties.find((candidate) => candidate.id === id);
  if (party === undefined) throw new Error(`the fixture has no party ${id}`);
  return party;
};

const findMessage = (id: string) => {
  const message = diagram.messages.find((candidate) => candidate.id === id);
  if (message === undefined) throw new Error(`the fixture has no message ${id}`);
  return message;
};

describe('the code drawer for a party', () => {
  it('opens one tab per method the arrows call, with the whole class last', () => {
    const tabs = listPartyCodeTabs(pythonSource, findParty('key'));
    assert.deepEqual(
      tabs.map((tab) => tab.label),
      ['generate_data_key', 'decrypt', 'rotate', 'whole class']
    );
    assert.equal(tabs[0].symbol, 'ToyKMS.generate_data_key');
    assert.equal(tabs[3].symbol, 'ToyKMS');
  });

  it('shows the exact sample lines with the numbers the Code tab uses', () => {
    const [generate] = listPartyCodeTabs(pythonSource, findParty('key'));
    assert.deepEqual(generate.range, [22, 25]);
    assert.equal(generate.lines[0].number, 22);
    assert.equal(generate.lines[0].text.trim(), 'def generate_data_key(self):');
    assert.ok(generate.notes.some((note) => note.line === 25));
  });

  it('lists the steps and lines that call each method', () => {
    const tabs = listPartyCodeTabs(pythonSource, findParty('key'));
    const decrypt = tabs.find((tab) => tab.label === 'decrypt');
    assert.deepEqual(decrypt?.usages, [
      { step: 3, stepNumber: 3, line: 41 },
      { step: 5, stepNumber: 5, line: 49 }
    ]);
  });

  it('reads the TypeScript line numbers when TypeScript is shown', () => {
    const [generate] = listPartyCodeTabs(typescriptSource, findParty('key'));
    assert.deepEqual(generate.range, [27, 31]);
    assert.match(generate.lines[0].text, /generateDataKey/);
  });

  it('opens nothing for a party without code', () => {
    assert.deepEqual(listPartyCodeTabs(pythonSource, findParty('database')), []);
  });
});

describe('the code drawer for an arrow', () => {
  it('opens the call site and the method it calls', () => {
    const tabs = listMessageCodeTabs(pythonSource, findMessage('ask-data-key'));
    assert.deepEqual(
      tabs.map((tab) => tab.label),
      ['call site', 'generate_data_key']
    );
    assert.deepEqual(tabs[0].range, [36, 36]);
    assert.match(tabs[0].lines[0].text, /kms\.generate_data_key\(\)/);
  });

  it('opens only the call site for an arrow that calls nothing', () => {
    const tabs = listMessageCodeTabs(pythonSource, findMessage('store-row'));
    assert.deepEqual(
      tabs.map((tab) => tab.label),
      ['call site']
    );
  });
});

describe('the steps a sequence diagram shows', () => {
  it('lists every step in run order, with the arrows each one sends', () => {
    const steps = listDiagramSteps(logic, diagram);
    assert.deepEqual(
      steps.map((step) => [step.step, step.messages.length]),
      [
        [0, 0],
        [1, 0],
        [2, 3],
        [3, 2],
        [4, 3],
        [5, 2]
      ]
    );
  });

  it('starts at the first step the reader needs unless a step was picked', () => {
    assert.equal(
      findShownDiagramStep(logic.steps, null),
      logic.steps.findIndex((step) => !step.skippable)
    );
    assert.equal(findShownDiagramStep(logic.steps, 0), 0);
    assert.equal(findShownDiagramStep(logic.steps, 4), 4);
  });
});
