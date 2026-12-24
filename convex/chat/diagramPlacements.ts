import { listDiagramLayers, listForwardEdges, placeRow } from './diagramLayers';

import type { DiagramArrangement, DiagramCell, DiagramPlacement, DrawableDiagram, FlowEdge } from '../lib/types';

const MOST_COLUMNS = 6;

const COLUMN_COUNTS = Array.from({ length: MOST_COLUMNS }, (_, index) => index + 1);

function transpose(placement: DiagramPlacement): DiagramPlacement {
  return new Map([...placement].map(([id, { column, row }]) => [id, { column: row, row: column }]));
}

function closeGaps(positions: number[]): (position: number) => number {
  const used = [...new Set(positions)].sort((first, second) => first - second);
  return (position) => used.indexOf(position);
}

function readGivenPlacement({ nodes }: DrawableDiagram): DiagramPlacement | null {
  const given = nodes.flatMap(({ id, column, row }): [string, DiagramCell][] =>
    column === undefined || row === undefined ? [] : [[id, { column, row }]]
  );
  const cells = given.map(([, cell]) => cell);
  const usedCells = new Set(cells.map(({ column, row }) => `${column},${row}`));
  if (given.length < nodes.length || usedCells.size < nodes.length) return null;
  const readColumn = closeGaps(cells.map((cell) => cell.column));
  const readRow = closeGaps(cells.map((cell) => cell.row));
  return new Map(given.map(([id, { column, row }]) => [id, { column: readColumn(column), row: readRow(row) }]));
}

function splitRows(layers: string[][], columnCount: number): string[][] {
  return layers.flatMap((layer) =>
    Array.from({ length: Math.ceil(layer.length / columnCount) }, (_, index) =>
      layer.slice(index * columnCount, (index + 1) * columnCount)
    )
  );
}

function placeLayers(layers: string[][], forward: FlowEdge[], columnLimit: number): DiagramPlacement {
  const rows = splitRows(layers, columnLimit);
  const columnCount = Math.max(...rows.map((row) => row.length));
  const widestRow = rows.findIndex((row) => row.length === columnCount);
  const order = [...rows.keys()].sort(
    (first, second) => Math.abs(first - widestRow) - Math.abs(second - widestRow) || first - second
  );
  const columns = new Map<string, number>();
  for (const rowIndex of order)
    for (const [id, column] of placeRow(rows[rowIndex], columns, forward, columnCount)) columns.set(id, column);
  return new Map(
    rows.flatMap((row, rowIndex) => row.map((id) => [id, { column: columns.get(id) ?? 0, row: rowIndex }]))
  );
}

function placeSnake(chain: string[], columnCount: number): DiagramPlacement {
  return new Map(
    chain.map((id, index) => {
      const row = Math.floor(index / columnCount);
      const step = index % columnCount;
      return [id, { column: row % 2 === 0 ? step : columnCount - 1 - step, row }];
    })
  );
}

function readPlacementKey(placement: DiagramPlacement): string {
  return [...placement]
    .map(([id, { column, row }]) => `${id}:${column},${row}`)
    .sort()
    .join('|');
}

export function listPlacements(diagram: DrawableDiagram): DiagramArrangement[] {
  const given = readGivenPlacement(diagram);
  const forward = listForwardEdges(diagram);
  const layers = listDiagramLayers(diagram, forward);
  const isChain = layers.every((layer) => layer.length === 1);
  const arrange = (placement: DiagramPlacement, splitCount: number): DiagramArrangement => ({
    placement,
    splitCount,
    isRearranged: given !== null
  });
  const layered = COLUMN_COUNTS.map((columnLimit) =>
    arrange(placeLayers(layers, forward, columnLimit), splitRows(layers, columnLimit).length - layers.length)
  );
  const snakes = COLUMN_COUNTS.slice(1).map((columnCount) => arrange(placeSnake(layers.flat(), columnCount), 0));
  const arrangements = [
    ...(given ? [given, transpose(given)].map((placement) => ({ placement, splitCount: 0, isRearranged: false })) : []),
    ...layered,
    ...layered.map((arrangement) => ({ ...arrangement, placement: transpose(arrangement.placement) })),
    ...(isChain ? snakes : [])
  ];
  const keys = arrangements.map(({ placement }) => readPlacementKey(placement));
  return arrangements.filter((_, index) => keys.indexOf(keys[index]) === index);
}
