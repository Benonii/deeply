import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { renderStoredMessage } from '../lib/chatHistory';
import { describeDiagram } from './diagram';
import { checkDiagram } from './diagramCheck';
import { completeDiagram } from './diagramCompletion';
import { FAKE_DIAGRAM } from './fakeReplies';
import { drawDiagramInput } from './validators';

import type { ChatDiagram, DrawDiagramOutcome, StoredChatRow } from '../lib/types';

const DRAWN: DrawDiagramOutcome = { kind: 'drawn' };

function withChanges(changes: Partial<ChatDiagram>): ChatDiagram {
  return { ...FAKE_DIAGRAM, ...changes };
}

function readProblems(outcome: DrawDiagramOutcome): string[] {
  return outcome.kind === 'rejected' ? outcome.problems : [];
}

function parseAndCheck(input: unknown): DrawDiagramOutcome {
  return checkDiagram(drawDiagramInput.parse(input));
}

describe('draw_diagram', () => {
  it('draws the fixture diagram', () => {
    assert.deepEqual(parseAndCheck(FAKE_DIAGRAM), DRAWN);
  });

  it('draws boxes and arrows that no step names, and labels of any length', () => {
    const [firstNode, ...otherNodes] = FAKE_DIAGRAM.nodes;
    const nodes = [{ ...firstNode, label: 'Plaintext that Alice wrote down first', column: 9 }, ...otherNodes];
    assert.deepEqual(parseAndCheck(withChanges({ nodes, steps: [{ title: 'Look', text: 'Look at it.' }] })), DRAWN);
  });

  it('draws a diagram with only labels and arrow ends', () => {
    const bare = {
      nodes: [{ label: 'Client' }, { label: 'Server' }],
      edges: [
        { from: 'client', to: 'Server' },
        { from: 'Server', to: 'Client', label: 'reply' }
      ],
      steps: [{ text: 'The client asks.', nodes: ['client'], edges: ['Client->Server'] }]
    };
    assert.deepEqual(parseAndCheck(bare), DRAWN);
    const completed = completeDiagram(drawDiagramInput.parse(bare));
    assert.deepEqual(
      completed.nodes.map(({ id, label }) => [id, label]),
      [
        ['Client', 'Client'],
        ['Server', 'Server']
      ]
    );
    assert.deepEqual(completed.steps, [
      { title: '', text: 'The client asks.', nodes: ['Client'], edges: ['Client->Server'] }
    ]);
  });

  it('finds an arrow a step names by the labels of its boxes', () => {
    const labelled = {
      nodes: [
        { id: 'c', label: 'Client' },
        { id: 's', label: 'Server' }
      ],
      edges: [{ id: 'ask', from: 'Client', to: 'Server' }],
      steps: [{ title: 'Ask', edges: ['client -> server'] }]
    };
    assert.deepEqual(parseAndCheck(labelled), DRAWN);
    assert.deepEqual(completeDiagram(drawDiagramInput.parse(labelled)).steps[0].edges, ['ask']);
  });

  it('keeps two arrows that share an id, and lights up both', () => {
    const { edges, steps } = completeDiagram({
      nodes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      edges: [
        { id: 'copy', from: 'a', to: 'b' },
        { id: 'copy', from: 'a', to: 'c' }
      ],
      steps: [{ title: 'Copy', edges: ['copy'] }]
    });
    assert.equal(new Set(edges.map((edge) => edge.id)).size, 2);
    assert.deepEqual(
      steps[0].edges,
      edges.map((edge) => edge.id)
    );
  });

  it('draws an arrow from a box to itself', () => {
    const edges = [...(FAKE_DIAGRAM.edges ?? []), { id: 'again', from: 'keystream', to: 'keystream' }];
    assert.deepEqual(parseAndCheck(withChanges({ edges })), DRAWN);
  });

  it('rejects arrows and steps that name unknown ids, and lists the ids that exist', () => {
    const outcome = parseAndCheck({
      nodes: [{ id: 'client' }, { id: 'server' }],
      edges: [
        { id: 'ask', from: 'client', to: 'server' },
        { id: 'stray', from: 'server', to: 'nowhere' }
      ],
      steps: [{ title: 'Ask', text: 'Ask.', nodes: ['ghost'], edges: ['missing-arrow'] }]
    });
    assert.deepEqual(readProblems(outcome), [
      'arrow stray points at unknown box nowhere',
      'step 1 highlights unknown box ghost',
      'step 1 highlights unknown arrow missing-arrow',
      'give every box its own id and use only ids that exist, or add what is missing. Boxes: client, server. Arrows: ask, stray'
    ]);
  });

  it('rejects two boxes with one id, since an arrow could mean either', () => {
    const problems = readProblems(parseAndCheck({ nodes: [{ id: 'page' }, { id: 'page' }] }));
    assert.equal(problems[0], 'two boxes have the id page');
  });

  it('remembers a drawn diagram by its title and steps, and forgets a rejected one', () => {
    const buildRow = (outcome: DrawDiagramOutcome) =>
      ({
        role: 'assistant',
        parts: [{ type: 'tool-draw_diagram', input: FAKE_DIAGRAM, output: outcome }]
      }) as unknown as StoredChatRow;
    assert.equal(renderStoredMessage(buildRow(DRAWN)), describeDiagram(FAKE_DIAGRAM));
    assert.match(
      renderStoredMessage(buildRow(DRAWN)),
      /Reusing a nonce leaks the other plaintext.*4\. Use the known plaintext/
    );
    assert.equal(renderStoredMessage(buildRow({ kind: 'rejected', problems: ['x'] })), '');
  });

  it('remembers a diagram without steps by its boxes', () => {
    const description = describeDiagram({ title: 'Storage', nodes: [{ label: 'Memory' }, { label: 'Disk' }] });
    assert.equal(description, '[drew the diagram "Storage" with the boxes: Memory; Disk]');
  });
});
