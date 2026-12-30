import { layoutFlow } from '../../lib/flowLayout';
import { boxesOverlap, EDGE_LABEL_FONT_SIZE, isNodeTextSqueezed, measureFlowScale } from '../../lib/flowGeometry';
import { listSegments, measureNode, NODE_LABEL_CHARACTER_WIDTH, NODE_LABEL_FONT_SIZE } from '../../lib/flowGeometry';
import { NODE_SUB_CHARACTER_WIDTH, NODE_SUB_FONT_SIZE } from '../../lib/flowGeometry';
import { boxAroundLabel } from '../../lib/flowLabels';
import { routeFlowEdges, segmentsCross } from '../../lib/flowRouting';
import { MINIMUM_TEXT_SIZE } from '../../lib/diagramText';
import { diagramLayoutThresholds } from './thresholds';

import type { FlowBlock, FlowBounds, FlowBox } from '../../lib/types';
import type { FlowEdge, FlowNode, RoutedFlowEdge } from '../../lib/types';

export const listPairs = <Part>(parts: Part[]): [Part, Part][] =>
  parts.flatMap((first, index) => parts.slice(index + 1).map((second): [Part, Part] => [first, second]));

const isOutside = (box: FlowBox, bounds: FlowBounds) =>
  box.left < 0 || box.top < 0 || box.right > bounds.width || box.bottom > bounds.height;

const listBoxProblems = (nodes: FlowNode[], bounds: FlowBounds): string[] => [
  ...listPairs(nodes)
    .filter(([first, second]) => boxesOverlap(measureNode(first), measureNode(second)))
    .map(([first, second]) => `boxes "${first.label}" and "${second.label}" overlap`),
  ...nodes.filter((node) => isOutside(measureNode(node), bounds)).map((node) => `box "${node.label}" is cut off`),
  ...nodes.flatMap((node) => {
    const width = node.w ?? measureNode(node).right - node.x;
    const isLabelSqueezed = isNodeTextSqueezed(node.label, NODE_LABEL_CHARACTER_WIDTH, width);
    const isSubSqueezed = node.sub !== undefined && isNodeTextSqueezed(node.sub, NODE_SUB_CHARACTER_WIDTH, width);
    return [
      ...(isLabelSqueezed ? [`box "${node.label}" label is too wide for its box`] : []),
      ...(isSubSqueezed ? [`box "${node.label}" subtitle "${node.sub}" is too wide for its box`] : [])
    ];
  })
];

const listLabelBoxes = (routes: RoutedFlowEdge[]) =>
  routes.flatMap(({ edge, label }) => (label === null ? [] : [{ edge, box: boxAroundLabel(label) }]));

export const listLabelProblems = (nodes: FlowNode[], routes: RoutedFlowEdge[], bounds: FlowBounds): string[] => {
  const labels = listLabelBoxes(routes);
  return [
    ...labels.filter(({ box }) => isOutside(box, bounds)).map(({ edge }) => `arrow ${edge.id} label is cut off`),
    ...labels.flatMap(({ edge, box }) =>
      nodes
        .filter((node) => boxesOverlap(box, measureNode(node)))
        .map((node) => `arrow ${edge.id} label covers box "${node.label}"`)
    ),
    ...listPairs(labels)
      .filter(([first, second]) => boxesOverlap(first.box, second.box))
      .map(([first, second]) => `arrow ${first.edge.id} and ${second.edge.id} labels overlap`)
  ];
};

export const countCrossings = (routes: RoutedFlowEdge[]): number =>
  listPairs(routes).reduce(
    (total, [first, second]) =>
      total +
      listSegments(first.points).reduce(
        (count, segment) => count + listSegments(second.points).filter((other) => segmentsCross(segment, other)).length,
        0
      ),
    0
  );

const listTextSizes = (nodes: FlowNode[], routes: RoutedFlowEdge[]): [string, number][] => [
  ['box labels', NODE_LABEL_FONT_SIZE],
  ...(nodes.some((node) => node.sub !== undefined) ? [['box subtitles', NODE_SUB_FONT_SIZE] as [string, number]] : []),
  ...(routes.some((route) => route.label !== null) ? [['arrow labels', EDGE_LABEL_FONT_SIZE] as [string, number]] : [])
];

const listSmallText = (sizes: [string, number][], canvasWidth: number, containerWidths: number[]): string[] =>
  containerWidths.flatMap((containerWidth) => {
    const scale = measureFlowScale(containerWidth, canvasWidth);
    const small = sizes
      .map(([kind, size]): [string, number] => [kind, size * scale])
      .filter(([, size]) => size < MINIMUM_TEXT_SIZE);
    if (small.length === 0) return [];
    const described = small.map(([kind, size]) => `${kind} at ${size.toFixed(1)}px`).join(', ');
    return [`at ${containerWidth}px wide it shows ${described}, below ${MINIMUM_TEXT_SIZE}px`];
  });

export function checkFlowGeometry(nodes: FlowNode[], edges: FlowEdge[], bounds: FlowBounds): string[] {
  const routes = routeFlowEdges(nodes, edges, bounds);
  const crossings = countCrossings(routes);
  const { maximumCrossings } = diagramLayoutThresholds;
  return [
    ...listBoxProblems(nodes, bounds),
    ...listLabelProblems(nodes, routes, bounds),
    ...(crossings > maximumCrossings ? [`arrows cross ${crossings} times; at most ${maximumCrossings} may`] : [])
  ];
}

export function checkFlowLayout(block: FlowBlock, containerWidths = diagramLayoutThresholds.containerWidths): string[] {
  const layout = layoutFlow(block.nodes, block.edges);
  const bounds = { width: layout.width, height: block.height ?? layout.height };
  const routes = routeFlowEdges(layout.nodes, block.edges, bounds);
  return [
    ...checkFlowGeometry(layout.nodes, block.edges, bounds),
    ...listSmallText(listTextSizes(layout.nodes, routes), bounds.width, containerWidths)
  ];
}
