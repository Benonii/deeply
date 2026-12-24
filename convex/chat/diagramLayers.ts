import type { DrawableDiagram, FlowEdge } from '../lib/types';

function averageOf(values: number[]): number | null {
  return values.length === 0 ? null : values.reduce((total, value) => total + value, 0) / values.length;
}

function canReach(start: string, goal: string, edges: FlowEdge[], visited = new Set<string>()): boolean {
  if (start === goal) return true;
  visited.add(start);
  return edges.some((edge) => edge.from === start && !visited.has(edge.to) && canReach(edge.to, goal, edges, visited));
}

function listForwardEdges({ nodes, edges }: DrawableDiagram): FlowEdge[] {
  const readingOrder = new Map(nodes.map((node, index) => [node.id, index]));
  const followsReadingOrder = ({ from, to }: FlowEdge) => (readingOrder.get(from) ?? 0) < (readingOrder.get(to) ?? 0);
  const forward = edges.filter(followsReadingOrder);
  for (const edge of edges)
    if (!followsReadingOrder(edge) && !canReach(edge.to, edge.from, forward)) forward.push(edge);
  return forward;
}

function measureDepths(diagram: DrawableDiagram, forward: FlowEdge[]): Map<string, number> {
  const depths = new Map(diagram.nodes.map((node) => [node.id, 0]));
  for (let pass = 1; pass < diagram.nodes.length; pass += 1)
    for (const { from, to } of forward) depths.set(to, Math.max(depths.get(to) ?? 0, (depths.get(from) ?? 0) + 1));
  return depths;
}

function sortByNeighbors(layer: string[], neighborLayer: string[], edges: FlowEdge[]): string[] {
  const positions = new Map(neighborLayer.map((id, index) => [id, index]));
  const measureCenter = (id: string, ownIndex: number) => {
    const neighbors = edges.flatMap((edge) => {
      if (edge.from !== id && edge.to !== id) return [];
      return positions.get(edge.from === id ? edge.to : edge.from) ?? [];
    });
    return averageOf(neighbors) ?? ownIndex;
  };
  const centers = new Map(layer.map((id, index) => [id, measureCenter(id, index)]));
  return [...layer].sort((first, second) => (centers.get(first) ?? 0) - (centers.get(second) ?? 0));
}

export function listDiagramLayers(diagram: DrawableDiagram): string[][] {
  const forward = listForwardEdges(diagram);
  const depths = measureDepths(diagram, forward);
  const layerCount = Math.max(...depths.values()) + 1;
  const layers = Array.from({ length: layerCount }, (_, depth) =>
    diagram.nodes.filter((node) => depths.get(node.id) === depth).map((node) => node.id)
  );
  for (let index = 1; index < layers.length; index += 1)
    layers[index] = sortByNeighbors(layers[index], layers[index - 1], forward);
  for (let index = layers.length - 2; index >= 0; index -= 1)
    layers[index] = sortByNeighbors(layers[index], layers[index + 1], forward);
  return layers;
}

export function placeRow(
  row: string[],
  placed: ReadonlyMap<string, number>,
  edges: FlowEdge[],
  columnCount: number
): Map<string, number> {
  const start = (columnCount - row.length) / 2;
  const wanted = row.map((id, index) => {
    const neighbors = edges.flatMap((edge) => {
      if (edge.from !== id && edge.to !== id) return [];
      return placed.get(edge.from === id ? edge.to : edge.from) ?? [];
    });
    return averageOf(neighbors) ?? start + index;
  });
  const columns: number[] = [];
  wanted.forEach((column, index) => {
    columns.push(Math.max(column, index === 0 ? 0 : columns[index - 1] + 1));
  });
  for (let index = row.length - 1; index >= 0; index -= 1)
    columns[index] = Math.min(columns[index], columnCount - row.length + index);
  return new Map(row.map((id, index) => [id, columns[index]]));
}
