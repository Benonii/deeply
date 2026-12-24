import { MONO_AVERAGE_EM, measureTextWidth, wrapWords } from '../lib/diagramText';
import { FLOW_NODE_WIDTH, NODE_LABEL_FONT_SIZE, NODE_SUB_FONT_SIZE, NODE_TEXT_INSET } from '../lib/flowGeometry';
import { EDGE_LABEL_FONT_SIZE, NODE_LABEL_LINE_HEIGHT, NODE_SUB_LINE_HEIGHT } from '../lib/flowGeometry';
import { EDGE_LABEL_LINE_HEIGHT, measureWidestLabelWord } from '../lib/flowLabels';

import type { DiagramColumns, DrawableDiagram, DrawableDiagramNode, FlowEdge } from '../lib/types';

const SMALLEST_NODE_WIDTH = 72;

const NODE_TEXT_PADDING = 24;

const COLUMN_GAPS = { smallest: 36, largest: 104, aroundLabel: 24 };

const ROW_GAP = { smallest: 46, aroundLabel: 18 };

function measureWidestWord(text: string, fontSize: number, averageEm?: number): number {
  return Math.max(0, ...text.split(/\s+/).map((word) => measureTextWidth(word, fontSize, averageEm)));
}

function breakLongWord(word: string, maximumWidth: number, fontSize: number, averageEm?: number): string[] {
  const pieces: string[] = [];
  for (const character of word) {
    const piece = `${pieces.at(-1) ?? ''}${character}`;
    if (pieces.length > 0 && measureTextWidth(piece, fontSize, averageEm) <= maximumWidth)
      pieces[pieces.length - 1] = piece;
    else pieces.push(character);
  }
  return pieces;
}

function wrapNodeText(text: string, maximumWidth: number, fontSize: number, averageEm?: number): string[] {
  const words = text.split(/\s+/).flatMap((word) => breakLongWord(word, maximumWidth, fontSize, averageEm));
  return wrapWords(words.join(' '), maximumWidth, fontSize, averageEm);
}

export function measureNarrowestNode(nodes: DrawableDiagramNode[]): number {
  const widestWord = Math.max(
    ...nodes.flatMap(({ label, sub = '' }) => [
      measureWidestWord(label, NODE_LABEL_FONT_SIZE),
      measureWidestWord(sub, NODE_SUB_FONT_SIZE, MONO_AVERAGE_EM)
    ])
  );
  return Math.min(FLOW_NODE_WIDTH, Math.max(SMALLEST_NODE_WIDTH, Math.ceil(widestWord) + NODE_TEXT_INSET));
}

export function fitColumns(
  diagram: DrawableDiagram,
  columnCount: number,
  room: number,
  narrowestNode: number
): DiagramColumns | null {
  if (columnCount === 1) return { nodeWidth: Math.min(FLOW_NODE_WIDTH, room), gap: 0 };
  const gapCount = Math.ceil(columnCount) - 1;
  const labelGap = measureWidestLabelWord(diagram.edges) + COLUMN_GAPS.aroundLabel;
  const wantedGap = Math.min(COLUMN_GAPS.largest, Math.max(COLUMN_GAPS.smallest, labelGap));
  const measureWidth = (gap: number) => Math.min(FLOW_NODE_WIDTH, Math.floor((room - gapCount * gap) / columnCount));
  const fittingGap = [wantedGap, COLUMN_GAPS.smallest].find((gap) => measureWidth(gap) >= narrowestNode);
  if (fittingGap === undefined) return null;
  const nodeWidth = measureWidth(fittingGap);
  const roomyGap = Math.floor((room - columnCount * nodeWidth) / gapCount);
  return { nodeWidth, gap: Math.max(fittingGap, Math.min(COLUMN_GAPS.largest, roomyGap)) };
}

export function measureRowGap(edges: FlowEdge[], width: number): number {
  const lineCounts = edges.map(
    ({ label = '' }) => wrapWords(label, width / 3, EDGE_LABEL_FONT_SIZE, MONO_AVERAGE_EM).length
  );
  return Math.max(ROW_GAP.smallest, Math.max(0, ...lineCounts) * EDGE_LABEL_LINE_HEIGHT + ROW_GAP.aroundLabel);
}

export function sizeNodes(nodes: DrawableDiagramNode[], nodeWidth: number) {
  const textWidth = nodeWidth - NODE_TEXT_INSET;
  return nodes.map(({ id, label, sub, tone }) => {
    const labelLines = wrapNodeText(label, textWidth, NODE_LABEL_FONT_SIZE);
    const subLines = sub ? wrapNodeText(sub, textWidth, NODE_SUB_FONT_SIZE, MONO_AVERAGE_EM) : [];
    const textHeight = labelLines.length * NODE_LABEL_LINE_HEIGHT + subLines.length * NODE_SUB_LINE_HEIGHT;
    return { id, label, sub, tone, labelLines, subLines, w: nodeWidth, h: textHeight + NODE_TEXT_PADDING };
  });
}
