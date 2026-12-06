import { FLOW_NODE_HEIGHT, FLOW_NODE_WIDTH } from './flowGeometry';
import { measureWidestLabelWord } from './flowLabels';

import type { FlowEdge, FlowLayoutNode, FlowNode } from './types';

const ROW_GAP = 132;
const MINIMUM_COLUMN_GAP = 72;
const MAXIMUM_COLUMN_GAP = 116;
const LABEL_CLEARANCE = 28;
const CANVAS_MARGIN = 24;
const MINIMUM_CANVAS_WIDTH = 1000;

export function layoutFlow(nodes: FlowLayoutNode[], edges: FlowEdge[], minimumCanvasWidth = MINIMUM_CANVAS_WIDTH) {
  const gridded = nodes.filter((node) => node.x === undefined || node.y === undefined);
  const cols = gridded.map((node) => node.col ?? 0);
  const minimumColumn = Math.min(...cols, 0),
    maximumColumn = Math.max(...cols, 0);
  const span = maximumColumn - minimumColumn;
  const columnGap = Math.min(
    MAXIMUM_COLUMN_GAP,
    Math.max(MINIMUM_COLUMN_GAP, measureWidestLabelWord(edges) + LABEL_CLEARANCE)
  );
  const canvasWidth = Math.max(
    minimumCanvasWidth,
    2 * CANVAS_MARGIN + span * (FLOW_NODE_WIDTH + columnGap) + FLOW_NODE_WIDTH
  );
  const placed: FlowNode[] = nodes.map((node) => {
    if (node.x !== undefined && node.y !== undefined) return node as FlowNode;
    const width = node.w ?? FLOW_NODE_WIDTH;
    const column = node.col ?? 0,
      row = node.row ?? 0;
    const x =
      span === 0
        ? (canvasWidth - width) / 2
        : CANVAS_MARGIN + ((column - minimumColumn) / span) * (canvasWidth - 2 * CANVAS_MARGIN - width);
    return { ...node, w: width, h: node.h ?? FLOW_NODE_HEIGHT, x: Math.round(x), y: 28 + row * ROW_GAP } as FlowNode;
  });
  const bottom = Math.max(...placed.map((node) => node.y + (node.h ?? FLOW_NODE_HEIGHT)));
  return { nodes: placed, width: canvasWidth, height: Math.max(240, bottom + 36) };
}
