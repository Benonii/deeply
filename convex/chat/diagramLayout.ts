import { FLOW_CANVAS_PADDING, pickCheapest } from '../lib/flowGeometry';
import { measureLayoutCost } from './diagramCost';
import { listPlacements } from './diagramPlacements';
import { fitColumns, measureNarrowestNode, measureRowGap, sizeNodes } from './diagramSizes';

import type { ChatDiagramLayout, DiagramFrame, DiagramPlacement } from '../lib/types';
import type { DrawableDiagram, FlowNode } from '../lib/types';

const SMALLEST_DRAWING_WIDTH = 200;

const MARGINS = [
  { sideMargin: 8, topMargin: 14 },
  { sideMargin: 52, topMargin: 14 },
  { sideMargin: 84, topMargin: 14 },
  { sideMargin: 8, topMargin: 52 }
];

function buildLayout(
  diagram: DrawableDiagram,
  placement: DiagramPlacement,
  { width, sideMargin, topMargin }: DiagramFrame
): ChatDiagramLayout | null {
  const columnCount = Math.max(...[...placement.values()].map((cell) => cell.column)) + 1;
  const columns = fitColumns(diagram, columnCount, width - 2 * sideMargin, measureNarrowestNode(diagram.nodes));
  if (columns === null) return null;
  const { nodeWidth, gap } = columns;
  const sizedNodes = sizeNodes(diagram.nodes, nodeWidth);
  const rowGap = measureRowGap(diagram.edges, width);
  const nodeHeight = Math.max(...sizedNodes.map((node) => node.h));
  const left = (width - columnCount * nodeWidth - (columnCount - 1) * gap) / 2;
  const nodes = sizedNodes.map((node): FlowNode => {
    const { column, row } = placement.get(node.id) ?? { column: 0, row: 0 };
    return {
      ...node,
      h: nodeHeight,
      x: Math.round(left + column * (nodeWidth + gap)),
      y: Math.round(topMargin + row * (nodeHeight + rowGap))
    };
  });
  return { nodes, width, height: Math.max(...nodes.map((node) => node.y)) + nodeHeight + topMargin };
}

export function layoutChatDiagram(diagram: DrawableDiagram, containerWidth: number): ChatDiagramLayout {
  const width = Math.max(SMALLEST_DRAWING_WIDTH, Math.floor(containerWidth) - 2 * FLOW_CANVAS_PADDING);
  const arrangements = listPlacements(diagram);
  const candidates = MARGINS.flatMap((margins) =>
    arrangements.flatMap((arrangement) => {
      const layout = buildLayout(diagram, arrangement.placement, { width, ...margins });
      return layout === null ? [] : [{ layout, cost: measureLayoutCost(diagram, layout, arrangement) }];
    })
  );
  return pickCheapest(candidates, (candidate) => candidate.cost).layout;
}
