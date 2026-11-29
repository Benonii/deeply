import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { renderStoredMessage } from '../lib/chatHistory';
import { checkDiagram, describeDiagram } from './diagram';
import { placeDiagramNodes } from './diagramLayout';
import { FAKE_DIAGRAM } from './fakeReplies';
import { drawDiagramInput } from './validators';

import type { ChatDiagram, StoredChatRow } from '../lib/types';

function withChanges(changes: Partial<ChatDiagram>): ChatDiagram {
  return { ...FAKE_DIAGRAM, ...changes };
}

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
      'step 5 highlights unknown arrow missing-arrow'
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
      'arrow loop starts and ends at the same box'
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
