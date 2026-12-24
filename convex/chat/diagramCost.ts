import { countCrossings, listLabelProblems, listPairs } from '../checks/diagramLayout/flowFit';
import { listSegments, measureNode, segmentCrossesBox } from '../lib/flowGeometry';
import { boxAroundLabel } from '../lib/flowLabels';
import { areJoined, routeFlowEdges, segmentsShareLine } from '../lib/flowRouting';

import type { ChatDiagramLayout, DiagramArrangement, DrawableDiagram } from '../lib/types';
import type { FlowNode, RoutedFlowEdge } from '../lib/types';

const COMFORTABLE_HEIGHT = 420;

const COSTS = {
  blockedArrow: 100000,
  labelProblem: 500,
  mergedArrow: 400,
  rearrangement: 120,
  struckLabel: 200,
  crossing: 160,
  layerSplit: 190,
  bend: 40,
  labelLine: 25,
  pixel: 0.3,
  tallPixel: 0.8
};

function countBlockedArrows(nodes: FlowNode[], routes: RoutedFlowEdge[], bounds: ChatDiagramLayout): number {
  return routes.filter(({ edge, points }) => {
    const boxes = nodes.filter((node) => node.id !== edge.from && node.id !== edge.to).map(measureNode);
    const isOutside = points.some(({ x, y }) => x < 2 || y < 2 || x > bounds.width - 2 || y > bounds.height - 2);
    return isOutside || listSegments(points).some((segment) => boxes.some((box) => segmentCrossesBox(segment, box)));
  }).length;
}

function countMergedArrows(routes: RoutedFlowEdge[]): number {
  return listPairs(routes).filter(
    ([first, second]) =>
      !areJoined(first.edge, second.edge) &&
      listSegments(first.points).some((segment) =>
        listSegments(second.points).some((other) => segmentsShareLine(segment, other))
      )
  ).length;
}

function countStruckLabels(routes: RoutedFlowEdge[]): number {
  const segments = routes.flatMap(({ points }) => listSegments(points));
  return routes.filter(({ label }) => {
    if (label === null) return false;
    const box = boxAroundLabel(label);
    return segments.some((segment) => segmentCrossesBox(segment, box));
  }).length;
}

function countExtraLabelLines(routes: RoutedFlowEdge[]): number {
  return routes.reduce((total, { label }) => total + (label === null ? 0 : label.lines.length - 1), 0);
}

export function measureLayoutCost(
  diagram: DrawableDiagram,
  layout: ChatDiagramLayout,
  { splitCount, isRearranged }: DiagramArrangement
): number {
  const routes = routeFlowEdges(layout.nodes, diagram.edges, layout, { joinsPlainArrows: true });
  const bendCount = routes.reduce((total, { points }) => total + points.length - 2, 0);
  return (
    countBlockedArrows(layout.nodes, routes, layout) * COSTS.blockedArrow +
    listLabelProblems(layout.nodes, routes, layout).length * COSTS.labelProblem +
    countMergedArrows(routes) * COSTS.mergedArrow +
    countStruckLabels(routes) * COSTS.struckLabel +
    countCrossings(routes) * COSTS.crossing +
    splitCount * COSTS.layerSplit +
    bendCount * COSTS.bend +
    countExtraLabelLines(routes) * COSTS.labelLine +
    layout.height * COSTS.pixel +
    Math.max(0, layout.height - COMFORTABLE_HEIGHT) * COSTS.tallPixel +
    (isRearranged ? COSTS.rearrangement : 0)
  );
}
