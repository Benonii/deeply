import { completeDiagram } from './diagramCompletion';

import type { ChatChart, ChatDiagram, ChatTable, ChatTableCell } from '../lib/types';
import type { DiagramShape, DrawDiagramOutcome } from '../lib/types';

function listDuplicates(ids: string[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) duplicates.add(id);
    seen.add(id);
  }
  return [...duplicates];
}

function listEdgeProblems(diagram: DiagramShape, nodeIds: Set<string>, canPointAtItself: boolean): string[] {
  return diagram.edges.flatMap((edge) => {
    const missingEnds = [edge.from, edge.to].filter((end) => !nodeIds.has(end));
    const unknownEnds = missingEnds.map((end) => `arrow ${edge.id} points at unknown box ${end}`);
    return edge.from === edge.to && !canPointAtItself
      ? [...unknownEnds, `arrow ${edge.id} starts and ends at the same box`]
      : unknownEnds;
  });
}

function listStepProblems(diagram: DiagramShape, nodeIds: Set<string>, edgeIds: Set<string>): string[] {
  return diagram.steps.flatMap((step, stepIndex) => [
    ...(step.nodes ?? [])
      .filter((nodeId) => !nodeIds.has(nodeId))
      .map((nodeId) => `step ${stepIndex + 1} highlights unknown box ${nodeId}`),
    ...(step.edges ?? [])
      .filter((edgeId) => !edgeIds.has(edgeId))
      .map((edgeId) => `step ${stepIndex + 1} highlights unknown arrow ${edgeId}`)
  ]);
}

export function listDiagramProblems(diagram: DiagramShape, canPointAtItself = false): string[] {
  const nodeIds = new Set(diagram.nodes.map((node) => node.id));
  const edgeIds = new Set(diagram.edges.map((edge) => edge.id));
  return [
    ...listDuplicates(diagram.nodes.map((node) => node.id)).map((id) => `two boxes have the id ${id}`),
    ...listDuplicates(diagram.edges.map((edge) => edge.id)).map((id) => `two arrows have the id ${id}`),
    ...listEdgeProblems(diagram, nodeIds, canPointAtItself),
    ...listStepProblems(diagram, nodeIds, edgeIds)
  ];
}

export function describeDiagram(diagram: ChatDiagram): string {
  const { title, nodes, steps } = completeDiagram(diagram);
  if (steps.length === 0)
    return `[drew the diagram "${title}" with the boxes: ${nodes.map((node) => node.label).join('; ')}]`;
  const stepLines = steps.map((step, stepIndex) => `${stepIndex + 1}. ${step.title || step.text}`).join('; ');
  return `[drew the diagram "${title}" with the steps: ${stepLines}]`;
}

function listSeriesProblems(chart: ChatChart): string[] {
  return chart.series.flatMap((series) => {
    const lengthProblem =
      series.values.length === chart.categories.length
        ? []
        : [`series ${series.name} has ${series.values.length} values for ${chart.categories.length} categories`];
    const hasBadValue = series.values.some((pointValue) => !Number.isFinite(pointValue));
    return hasBadValue ? [...lengthProblem, `series ${series.name} has a value that is not a number`] : lengthProblem;
  });
}

export function checkChart(chart: ChatChart): DrawDiagramOutcome {
  const problems = [
    ...listDuplicates(chart.categories).map((category) => `two categories are named ${category}`),
    ...listDuplicates(chart.series.map((series) => series.name)).map((name) => `two series are named ${name}`),
    ...listSeriesProblems(chart)
  ];
  return problems.length === 0 ? { kind: 'drawn' } : { kind: 'rejected', problems };
}

export function describeChart(chart: ChatChart): string {
  const seriesLines = chart.series.map(
    (series) =>
      `${series.name}: ${series.values.map((pointValue, categoryIndex) => `${chart.categories[categoryIndex]}=${pointValue}`).join(', ')}`
  );
  return `[drew the ${chart.kind} chart "${chart.title}", ${chart.yAxisLabel} by ${chart.xAxisLabel}. ${seriesLines.join('; ')}]`;
}

const TABLE_LIMITS = { fewestColumns: 2, mostColumns: 6, mostRows: 12 };

export const MISSING_CELL_TEXT = 'Not given';

export function readCellText(cell: ChatTableCell | undefined): string | null {
  const text = String(cell ?? '').trim();
  return text.length > 0 ? text : null;
}

export function readTableRow(table: ChatTable, row: ChatTableCell[]) {
  const [label = null, ...valueTexts] = table.columns.map((_, columnIndex) => readCellText(row[columnIndex]));
  return { label, valueTexts };
}

function listRowProblems(table: ChatTable, row: ChatTableCell[], rowIndex: number): string[] {
  const { label, valueTexts } = readTableRow(table, row);
  const rowName = label ? `row "${label}"` : `row ${rowIndex + 1}`;
  const hasExtraCell = row.slice(table.columns.length).some((cell) => readCellText(cell) !== null);
  return [
    ...(hasExtraCell ? [`${rowName} has ${row.length} cells for ${table.columns.length} columns`] : []),
    ...(label === null && valueTexts.every((text) => text === null) ? [`${rowName} is empty`] : [])
  ];
}

function listTableSizeProblems({ columns, rows }: ChatTable): string[] {
  const { fewestColumns, mostColumns, mostRows } = TABLE_LIMITS;
  const hasColumnCount = columns.length >= fewestColumns && columns.length <= mostColumns;
  return [
    ...(hasColumnCount ? [] : [`the table has ${columns.length} columns, use ${fewestColumns} to ${mostColumns}`]),
    ...(rows.length <= mostRows ? [] : [`the table has ${rows.length} rows, use at most ${mostRows}`])
  ];
}

export function checkTable(table: ChatTable): DrawDiagramOutcome {
  const hasAnyValue = table.rows.some((row) => readTableRow(table, row).valueTexts.some((text) => text !== null));
  const problems = [
    ...listTableSizeProblems(table),
    ...(hasAnyValue ? [] : ['no row has a value after its label']),
    ...table.columns.flatMap((column, columnIndex) =>
      columnIndex > 0 && readCellText(column) === null ? [`column ${columnIndex + 1} has no header`] : []
    ),
    ...table.rows.flatMap((row, rowIndex) => listRowProblems(table, row, rowIndex))
  ];
  return problems.length === 0 ? { kind: 'drawn' } : { kind: 'rejected', problems };
}

export function describeTable(table: ChatTable): string {
  const rowLines = table.rows.map((row) => {
    const { label, valueTexts } = readTableRow(table, row);
    const cells = valueTexts.map((text, index) => `${table.columns[index + 1]}=${text ?? MISSING_CELL_TEXT}`);
    return `${label ?? MISSING_CELL_TEXT}: ${cells.join(', ')}`;
  });
  return `[drew the table "${readCellText(table.title) ?? table.columns.join(', ')}". ${rowLines.join('; ')}]`;
}
