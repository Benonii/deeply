import type { ChatDiagram, PlacedDiagramNode } from '../lib/types';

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
