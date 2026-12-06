import { layoutFlow } from '../lib/flowLayout';

import type { ChatDiagram, FlowLayoutNode, PlacedDiagramNode } from '../lib/types';

const COMPACT_WIDTH = 560;

const COMPACT_SMALLEST_SCALE = 0.68;

function readCellKey(node: { column?: number; row?: number }): string {
  return `${node.column},${node.row}`;
}

function hasUsablePositions(diagram: ChatDiagram): boolean {
  const isEveryNodePlaced = diagram.nodes.every((node) => node.column !== undefined && node.row !== undefined);
  const cellKeys = new Set(diagram.nodes.map(readCellKey));
  return isEveryNodePlaced && cellKeys.size === diagram.nodes.length;
}

function readLayerDepths(diagram: ChatDiagram): Map<string, number> {
  const depths = new Map(diagram.nodes.map((node) => [node.id, 0]));
  for (let pass = 0; pass < diagram.nodes.length; pass += 1) {
    for (const edge of diagram.edges) {
      const fromDepth = depths.get(edge.from);
      const toDepth = depths.get(edge.to);
      if (fromDepth === undefined || toDepth === undefined) continue;
      if (toDepth <= fromDepth) depths.set(edge.to, fromDepth + 1);
    }
  }
  return depths;
}

function placeByLayers(diagram: ChatDiagram): PlacedDiagramNode[] {
  const depths = readLayerDepths(diagram);
  const nodesPlacedPerColumn = new Map<number, number>();
  return diagram.nodes.map((node) => {
    const column = Math.min(depths.get(node.id) ?? 0, diagram.nodes.length);
    const row = nodesPlacedPerColumn.get(column) ?? 0;
    nodesPlacedPerColumn.set(column, row + 1);
    return { ...node, column, row };
  });
}

export function placeDiagramNodes(diagram: ChatDiagram): PlacedDiagramNode[] {
  if (!hasUsablePositions(diagram)) return placeByLayers(diagram);
  return diagram.nodes.map((node) => ({ ...node, column: node.column ?? 0, row: node.row ?? 0 }));
}

export function isCompactChatWidth(containerWidth: number): boolean {
  return containerWidth < COMPACT_WIDTH;
}

export function measureSmallestDiagramWidth(canvasWidth: number, isCompact: boolean): number {
  return isCompact ? Math.round(canvasWidth * COMPACT_SMALLEST_SCALE) : 0;
}

function toGridNodes(placedNodes: PlacedDiagramNode[], isTransposed: boolean): FlowLayoutNode[] {
  return placedNodes.map((node) => ({
    id: node.id,
    label: node.label,
    ...(node.sub ? { sub: node.sub } : {}),
    ...(node.tone ? { tone: node.tone } : {}),
    col: isTransposed ? node.row : node.column,
    row: isTransposed ? node.column : node.row
  }));
}

export function layoutChatDiagram(diagram: ChatDiagram, isCompact: boolean) {
  const placedNodes = placeDiagramNodes(diagram);
  const sideways = layoutFlow(toGridNodes(placedNodes, false), diagram.edges, 0);
  if (!isCompact) return sideways;
  const upright = layoutFlow(toGridNodes(placedNodes, true), diagram.edges, 0);
  return upright.width < sideways.width ? upright : sideways;
}
