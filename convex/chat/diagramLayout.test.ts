import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { listLabelProblems } from '../checks/diagramLayout/flowFit';
import { boxesOverlap, listSegments, measureNode, segmentCrossesBox } from '../lib/flowGeometry';
import { NODE_LABEL_FONT_SIZE } from '../lib/flowGeometry';
import { routeFlowEdges } from '../lib/flowRouting';
import { completeDiagram } from './diagramCompletion';
import { layoutChatDiagram } from './diagramLayout';
import { FAKE_DIAGRAM } from './fakeReplies';

import type { ChatDiagram, DrawableDiagram } from '../lib/types';

const CARD_WIDTHS = [300, 326, 356, 405, 441, 656, 705, 1100];

const linkInOrder = (ids: string[]) => ids.slice(1).map((id, index) => ({ from: ids[index], to: id }));

const CHAIN_LABELS = ['HTML bytes', 'Tokens', 'DOM tree', 'CSSOM tree', 'Computed style', 'Layout', 'Paint', 'Frame'];

const DIAGRAMS: Record<string, ChatDiagram> = {
  placed: FAKE_DIAGRAM,
  chain: { nodes: CHAIN_LABELS.map((label) => ({ label })), edges: linkInOrder(CHAIN_LABELS) },
  cycle: {
    nodes: ['Run a task', 'Empty microtasks', 'Render', 'Wait'].map((label) => ({ label })),
    edges: linkInOrder(['Run a task', 'Empty microtasks', 'Render', 'Wait', 'Run a task'])
  },
  fanOut: {
    nodes: ['Topic', 'Email receipts', 'Stock count', 'Shipping labels', 'Fraud scoring', 'Sales analytics'].map(
      (label) => ({ label })
    ),
    edges: ['Email receipts', 'Stock count', 'Shipping labels', 'Fraud scoring', 'Sales analytics'].map((to) => ({
      from: 'Topic',
      to
    }))
  },
  tree: {
    nodes: ['root', 'left', 'right', 'leaf one', 'leaf two', 'leaf three', 'leaf four'].map((id) => ({ id })),
    edges: [
      { from: 'root', to: 'left' },
      { from: 'root', to: 'right' },
      { from: 'left', to: 'leaf one' },
      { from: 'left', to: 'leaf two' },
      { from: 'right', to: 'leaf three' },
      { from: 'right', to: 'leaf four' }
    ]
  },
  selfArrow: {
    nodes: [{ id: 'poll', label: 'Poll the queue' }, { id: 'work' }],
    edges: [
      { from: 'poll', to: 'poll', label: 'empty' },
      { from: 'poll', to: 'work', label: 'got a job' }
    ]
  },
  longText: {
    nodes: [
      { id: 'read', label: 'readSessionTokenFromTheRequestHeader', sub: 'https://api.example/v1/sessions/current' },
      { id: 'check' },
      { id: 'store' }
    ],
    edges: [
      { from: 'read', to: 'check', label: 'only when the request has a valid session token' },
      { from: 'check', to: 'store', label: 'after the check passes' }
    ]
  },
  chinese: {
    nodes: [
      { id: 'ask', label: '浏览器向域名解析服务器发送查询请求', sub: '端口五十三' },
      { id: 'find', label: '服务器查找对应的网络地址' },
      { id: 'reply', label: '返回结果并缓存' }
    ],
    edges: [
      { from: 'ask', to: 'find', label: '查询' },
      { from: 'find', to: 'reply', label: '找到地址' }
    ]
  },
  unlinked: { nodes: ['Memory', 'Disk', 'Network disk', 'Object storage'].map((label) => ({ label })) }
};

const placeNodes = (diagram: DrawableDiagram, width: number) =>
  new Map(layoutChatDiagram(diagram, width).nodes.map((node) => [node.id, node]));

describe('the chat diagram layout', () => {
  for (const [name, input] of Object.entries(DIAGRAMS)) {
    it(`fits the ${name} diagram in the card at every width, with no box covered`, () => {
      const diagram = completeDiagram(input);
      for (const cardWidth of CARD_WIDTHS) {
        const layout = layoutChatDiagram(diagram, cardWidth);
        const boxes = layout.nodes.map((node) => ({ id: node.id, box: measureNode(node) }));
        assert.equal(boxes.length, diagram.nodes.length);
        for (const { id, box } of boxes) {
          assert.ok(box.left >= 0 && box.right <= cardWidth - 20 && box.bottom <= layout.height, `${id} is cut off`);
          for (const other of boxes) if (other.id !== id) assert.ok(!boxesOverlap(box, other.box), `${id} overlaps`);
        }
        const routes = routeFlowEdges(layout.nodes, diagram.edges, layout, { joinsPlainArrows: true });
        assert.deepEqual(listLabelProblems(layout.nodes, routes, layout), [], `labels at ${cardWidth}px`);
        for (const { edge, points } of routes)
          for (const { id, box } of boxes)
            if (id !== edge.from && id !== edge.to)
              assert.ok(
                !listSegments(points).some((segment) => segmentCrossesBox(segment, box)),
                `${edge.id} runs through ${id} at ${cardWidth}px`
              );
      }
    });
  }

  it('splits a word that is wider than its box and keeps every character', () => {
    const label = 'readSessionTokenFromTheRequestHeader';
    const diagram = completeDiagram({ nodes: [{ id: 'read', label }, { id: 'check' }] });
    const labelLines = placeNodes(diagram, 326).get('read')?.labelLines ?? [];
    assert.ok(labelLines.length > 1);
    assert.equal(labelLines.join(''), label);
  });

  it('gives a Chinese character its full width, so no line is wider than its box', () => {
    for (const width of CARD_WIDTHS)
      for (const node of layoutChatDiagram(completeDiagram(DIAGRAMS.chinese), width).nodes)
        for (const line of node.labelLines ?? [])
          assert.ok(line.length * NODE_LABEL_FONT_SIZE <= (node.w ?? 0), `${line} spills at ${width}px`);
  });

  it('keeps every box a real size in a card narrower than a phone', () => {
    const { nodes, width } = layoutChatDiagram(completeDiagram(DIAGRAMS.chain), 90);
    assert.ok(nodes.every((node) => (node.w ?? 0) >= 72 && node.x >= 0 && node.x + (node.w ?? 0) <= width));
  });

  it('keeps the arrangement the model gave when it fits', () => {
    const diagram = completeDiagram({
      nodes: [
        { id: 'north', column: 0, row: 0 },
        { id: 'south', column: 0, row: 5 },
        { id: 'east', column: 3, row: 0 }
      ],
      edges: [{ from: 'south', to: 'north' }]
    });
    const nodes = placeNodes(diagram, 656);
    assert.equal(nodes.get('north')?.x, nodes.get('south')?.x);
    assert.equal(nodes.get('north')?.y, nodes.get('east')?.y);
    assert.ok((nodes.get('south')?.y ?? 0) > (nodes.get('north')?.y ?? 0));
  });

  it('puts a later box after an earlier one when an arrow points back', () => {
    const labels = ['Write', 'Check', 'Fix', 'Ship'];
    const diagram = completeDiagram({
      nodes: labels.map((label) => ({ label })),
      edges: [...linkInOrder(labels), { from: 'Fix', to: 'Write', label: 'again' }]
    });
    const nodes = placeNodes(diagram, 1100);
    const columns = labels.map((label) => nodes.get(label)?.x ?? 0);
    assert.deepEqual(
      columns,
      [...columns].sort((first, second) => first - second)
    );
  });
});
