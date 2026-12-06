import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { renderStoredMessage } from '../lib/chatHistory';
import { describeDiagram } from './diagram';
import { checkDiagram, countDiagramRejections } from './diagramCheck';
import { placeDiagramNodes } from './diagramLayout';
import { FAKE_DIAGRAM } from './fakeReplies';
import { drawDiagramInput } from './validators';

import type { ModelMessage } from 'ai';
import type { ChatDiagram, DrawDiagramOutcome, StoredChatRow } from '../lib/types';

function withChanges(changes: Partial<ChatDiagram>): ChatDiagram {
  return { ...FAKE_DIAGRAM, ...changes };
}

function readProblems(outcome: DrawDiagramOutcome): string[] {
  return outcome.kind === 'rejected' ? outcome.problems : [];
}

function toToolResult(outcome: DrawDiagramOutcome): ModelMessage {
  return {
    role: 'tool',
    content: [
      { type: 'tool-result', toolCallId: 'draw', toolName: 'draw_diagram', output: { type: 'json', value: outcome } }
    ]
  };
}

const [firstStep, ...laterSteps] = FAKE_DIAGRAM.steps;

const UNUSED_KEYSTREAM_DIAGRAM = withChanges({
  steps: [{ ...firstStep, nodes: ['alice-plaintext', 'bob-plaintext'] }, ...laterSteps]
});

describe('draw_diagram', () => {
  it('accepts the fixture diagram', () => {
    assert.ok(drawDiagramInput.safeParse(FAKE_DIAGRAM).success);
    assert.deepEqual(checkDiagram(FAKE_DIAGRAM), { kind: 'drawn' });
  });

  it('rejects a grid column past the limit', () => {
    const [firstNode, ...otherNodes] = FAKE_DIAGRAM.nodes;
    const wideNode = { ...firstNode, column: 6 };
    assert.equal(drawDiagramInput.safeParse(withChanges({ nodes: [wideNode, ...otherNodes] })).success, false);
  });

  it('names arrows and steps that point at unknown ids', () => {
    const outcome = checkDiagram(
      withChanges({
        edges: [...FAKE_DIAGRAM.edges, { id: 'stray', from: 'keystream', to: 'nowhere' }],
        steps: [...FAKE_DIAGRAM.steps, { title: 'Extra', text: 'Extra.', nodes: ['ghost'], edges: ['missing-arrow'] }]
      })
    );
    assert.equal(outcome.kind, 'rejected');
    assert.ok(outcome.kind === 'rejected');
    assert.deepEqual(outcome.problems, [
      'arrow stray points at unknown box nowhere',
      'step 5 highlights unknown box ghost',
      'step 5 highlights unknown arrow missing-arrow',
      'arrow stray is in no step'
    ]);
  });

  it('rejects duplicate ids and self arrows', () => {
    const [firstNode, secondNode] = FAKE_DIAGRAM.nodes;
    const outcome = checkDiagram(
      withChanges({
        nodes: [firstNode, { ...secondNode, id: firstNode.id, column: firstNode.column, row: firstNode.row }],
        edges: [{ id: 'loop', from: firstNode.id, to: firstNode.id }],
        steps: [FAKE_DIAGRAM.steps[0]].map((step) => ({ title: step.title, text: step.text }))
      })
    );
    assert.ok(outcome.kind === 'rejected');
    assert.deepEqual(outcome.problems, [
      `two boxes have the id ${firstNode.id}`,
      'arrow loop starts and ends at the same box',
      'box "Keystream" is in no step',
      'arrow loop is in no step',
      'step 1 highlights nothing'
    ]);
  });

  it('remembers a drawn diagram by its title and steps, and forgets a rejected one', () => {
    const drawnRow = {
      role: 'assistant',
      parts: [{ type: 'tool-draw_diagram', input: FAKE_DIAGRAM, output: { kind: 'drawn' } }]
    } as unknown as StoredChatRow;
    assert.equal(renderStoredMessage(drawnRow), describeDiagram(FAKE_DIAGRAM));
    assert.match(
      renderStoredMessage(drawnRow),
      /Reusing a nonce leaks the other plaintext.*4\. Use the known plaintext/
    );
    const rejectedRow = {
      role: 'assistant',
      parts: [{ type: 'tool-draw_diagram', input: FAKE_DIAGRAM, output: { kind: 'rejected', problems: ['x'] } }]
    } as unknown as StoredChatRow;
    assert.equal(renderStoredMessage(rejectedRow), '');
  });

  it('keeps the positions the model gave', () => {
    const placed = placeDiagramNodes(FAKE_DIAGRAM);
    assert.deepEqual(
      placed.map((node) => [node.column, node.row]),
      FAKE_DIAGRAM.nodes.map((node) => [node.column, node.row])
    );
  });

  it('places boxes by arrow depth when positions are missing or clash', () => {
    const unplacedNodes = FAKE_DIAGRAM.nodes.map(({ column, row, ...node }) => node);
    const placedByLayers = placeDiagramNodes(withChanges({ nodes: unplacedNodes }));
    const positions = Object.fromEntries(placedByLayers.map((node) => [node.id, [node.column, node.row]]));
    assert.deepEqual(positions, {
      'alice-plaintext': [0, 0],
      keystream: [0, 1],
      'bob-plaintext': [0, 2],
      'alice-ciphertext': [1, 0],
      'bob-ciphertext': [1, 1],
      'both-ciphertexts': [2, 0],
      'bob-recovered': [3, 0]
    });
    const clashingNodes = FAKE_DIAGRAM.nodes.map((node) => ({ ...node, column: 0, row: 0 }));
    const placedAfterClash = placeDiagramNodes(withChanges({ nodes: clashingNodes }));
    assert.equal(new Set(placedAfterClash.map((node) => `${node.column},${node.row}`)).size, clashingNodes.length);
  });

  it('survives an arrow loop', () => {
    const loopingEdges = [
      { id: 'forward', from: 'alice-plaintext', to: 'keystream' },
      { id: 'back', from: 'keystream', to: 'alice-plaintext' }
    ];
    const placed = placeDiagramNodes(
      withChanges({
        nodes: FAKE_DIAGRAM.nodes.slice(0, 2).map(({ column, row, ...node }) => node),
        edges: loopingEdges
      })
    );
    assert.equal(new Set(placed.map((node) => `${node.column},${node.row}`)).size, 2);
  });
});

describe('draw_diagram checks before drawing', () => {
  it('draws a diagram whose boxes and arrows each belong to a step', () => {
    assert.deepEqual(checkDiagram(FAKE_DIAGRAM), { kind: 'drawn' });
  });

  it('rejects a box that no step uses', () => {
    assert.deepEqual(readProblems(checkDiagram(UNUSED_KEYSTREAM_DIAGRAM)), ['box "Keystream" is in no step']);
  });

  it('rejects a box label longer than four words', () => {
    const [firstNode, ...otherNodes] = FAKE_DIAGRAM.nodes;
    const longLabelNode = { ...firstNode, label: 'Plaintext Alice wrote down first' };
    assert.deepEqual(readProblems(checkDiagram(withChanges({ nodes: [longLabelNode, ...otherNodes] }))), [
      'box label "Plaintext Alice wrote down first" has 5 words; use 1 to 4',
      'box "Plaintext Alice wrote down first" label is too wide for its box'
    ]);
  });

  it('rejects a diagram too wide for the chat card', () => {
    const corners = ['sender', 'router', 'switch', 'receiver'];
    const wideDiagram: ChatDiagram = {
      title: 'A packet crossing the network',
      nodes: corners.map((id, index) => ({ id, label: id, column: index, row: index })),
      edges: corners.slice(1).map((id, index) => ({ id: `to-${id}`, from: corners[index], to: id })),
      steps: corners
        .slice(1)
        .map((id, index) => ({ title: `Hop ${index + 1}`, text: `It reaches the ${id}.`, edges: [`to-${id}`] }))
    };
    assert.deepEqual(readProblems(checkDiagram(wideDiagram)), [
      'at 360px wide the drawing needs 642px but the card shows 340px; place the boxes in at most 3 rows or at most 3 columns'
    ]);
  });

  it('draws anyway after two rejected redraws in one reply, counting only this reply', () => {
    const messages: ModelMessage[] = [
      toToolResult({ kind: 'rejected', problems: ['an earlier reply'] }),
      { role: 'user', content: 'Draw how nonce reuse leaks the plaintext.' }
    ];
    const outcomes = [1, 2, 3].map(() => {
      const outcome = checkDiagram(UNUSED_KEYSTREAM_DIAGRAM, countDiagramRejections(messages));
      messages.push(toToolResult(outcome));
      return outcome.kind;
    });
    assert.deepEqual(outcomes, ['rejected', 'rejected', 'drawn']);
  });

  it('keeps rejecting unknown ids after the cap, since they cannot be drawn', () => {
    const brokenDiagram = withChanges({
      steps: [...FAKE_DIAGRAM.steps, { title: 'Extra', text: 'Extra.', nodes: ['ghost'] }]
    });
    assert.equal(checkDiagram(brokenDiagram, 2).kind, 'rejected');
  });
});
