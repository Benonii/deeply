import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildEnvelopePack, codeLogicExamples } from '../codeLogic/examples';
import { checkDiagramLayout } from './check';
import { buildFlowPack, CRAMPED_FLOW, REQUEST_FLOW, TANGLED_FLOW } from './examples';
import { checkFlowLayout } from './flowFit';

import type { CodeLogic } from '../../lib/courseSchema';
import type { CodeDiagram, FlowBlock } from '../../lib/types';

const listProblems = (block: FlowBlock) =>
  checkDiagramLayout(buildFlowPack(block)).problems.map((problem) => problem.message);

const editDiagram = (edit: (diagram: CodeDiagram, logic: CodeLogic) => void) => {
  const logic = structuredClone(codeLogicExamples.logic);
  if (logic.diagram === undefined) throw new Error('the envelope fixture has no diagram');
  edit(logic.diagram, logic);
  return checkDiagramLayout(buildEnvelopePack(logic)).problems.map((problem) => problem.message);
};

const assertMentions = (messages: string[], expected: RegExp[]) => {
  for (const pattern of expected)
    assert.ok(
      messages.some((message) => pattern.test(message)),
      `no problem matches ${pattern}: ${messages.join(' | ')}`
    );
};

describe('the diagram layout check on course flow blocks', () => {
  it('passes a tidy flow at a wide container', () => {
    assert.deepEqual(checkFlowLayout(REQUEST_FLOW, [1440]), []);
  });

  it('flags text the scaled drawing shrinks below 12px on narrow containers', () => {
    const problems = checkFlowLayout(REQUEST_FLOW);
    assertMentions(problems, [/at 360px wide it shows box labels at \d+\.\dpx/, /arrow labels/]);
    assert.ok(problems.every((problem) => !problem.startsWith('at 1440px')));
  });

  it('flags boxes no step uses, arrows no step uses and steps that highlight nothing', () => {
    const problems = listProblems({
      ...REQUEST_FLOW,
      nodes: [...REQUEST_FLOW.nodes, { id: 'log', label: 'Log', col: 4, row: 0 }],
      edges: [...REQUEST_FLOW.edges, { id: 'audit', from: 'server', to: 'log' }],
      steps: [...REQUEST_FLOW.steps, { title: 'Wait', text: 'Nothing happens.' }]
    });
    assertMentions(problems, [/box "Log" is in no step/, /arrow audit is in no step/, /step 5 highlights nothing/]);
  });

  it('flags too many boxes and labels longer than four words', () => {
    const extraNodes = ['one', 'two', 'three', 'four', 'five'].map((id, index) => ({
      id,
      label: `Worker ${id}`,
      col: index % 4,
      row: 3
    }));
    const problems = listProblems({
      ...REQUEST_FLOW,
      nodes: [...REQUEST_FLOW.nodes, ...extraNodes],
      edges: [...REQUEST_FLOW.edges, { id: 'long', from: 'client', to: 'store', label: 'sends the whole thing over' }],
      steps: [
        ...REQUEST_FLOW.steps,
        { title: 'All', text: 'Everyone works.', nodes: extraNodes.map((node) => node.id) }
      ]
    });
    assertMentions(problems, [/has 8 boxes; a diagram needs 2 to 7/, /arrow label "sends the whole thing over"/]);
  });

  it('reuses the chat id checks for arrows that point at missing boxes', () => {
    const problems = listProblems({
      ...REQUEST_FLOW,
      edges: [...REQUEST_FLOW.edges, { id: 'lost', from: 'server', to: 'nowhere' }]
    });
    assertMentions(problems, [/arrow lost points at unknown box nowhere/]);
  });

  it('flags overlapping boxes and a label too wide for its box', () => {
    assertMentions(checkFlowLayout(CRAMPED_FLOW, [1440]), [
      /boxes "Client" and "Server" overlap/,
      /box "Authorization middleware" label is too wide for its box/
    ]);
  });

  it('flags arrows that cross more than once', () => {
    assertMentions(checkFlowLayout(TANGLED_FLOW, [1440]), [/arrows cross \d+ times; at most 1 may/]);
  });
});

describe('the diagram layout check on code sequence diagrams', () => {
  it('passes the envelope encryption diagram', () => {
    assert.deepEqual(checkDiagramLayout(buildEnvelopePack(codeLogicExamples.logic)).problems, []);
  });

  it('flags a party label wider than its column at 360px', () => {
    const problems = editDiagram((diagram) => {
      diagram.parties[0].label = 'Hardware security module';
      diagram.parties.push({ id: 'audit', label: 'Audit trail', identifier: 'rows' });
      diagram.messages.push({ ...diagram.messages[2], id: 'audit-row', to: 'audit' });
    });
    assertMentions(problems, [/party "Hardware security module" label is wider than its \d+px column at 360px/]);
  });

  it('flags a message label that needs more than two lines', () => {
    const problems = editDiagram((diagram) => {
      diagram.messages[2].label = 'the locked data key and the locked API key';
    });
    assertMentions(problems, [/message store-row label takes \d lines at 360px; at most 2 fit/]);
  });

  it('flags a party no message reaches and a later step with no arrow', () => {
    const problems = editDiagram((diagram) => {
      diagram.parties.push({ id: 'clock', label: 'Clock', identifier: 'rows' });
      diagram.messages = diagram.messages.filter((message) => message.step !== 4);
    });
    assertMentions(problems, [/party "Clock" is in no step/, /step 4 has no arrow in the diagram/]);
  });

  it('flags a party label longer than four words', () => {
    const problems = editDiagram((diagram) => {
      diagram.parties[2].label = 'The big shared database';
      diagram.parties[1].label = 'The main app server code';
    });
    assertMentions(problems, [/party label "The main app server code" has 5 words/]);
  });
});
