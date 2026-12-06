import { isCompactChatWidth, layoutChatDiagram, measureSmallestDiagramWidth } from '../../chat/diagramLayout';
import { FLOW_CANVAS_PADDING } from '../../lib/flowGeometry';
import { checkFlowGeometry } from './flowFit';
import { diagramLayoutThresholds } from './thresholds';

import type { ChatDiagram } from '../../lib/types';

const { chatContainerWidths, chatOverflowAllowance } = diagramLayoutThresholds;

const checkSideScroll = (canvasWidth: number, isCompact: boolean, containerWidth: number): string[] => {
  const drawingWidth = measureSmallestDiagramWidth(canvasWidth, isCompact);
  const visibleWidth = containerWidth - 2 * FLOW_CANVAS_PADDING;
  if (drawingWidth <= visibleWidth * (1 + chatOverflowAllowance)) return [];
  return [
    `at ${containerWidth}px wide the drawing needs ${drawingWidth}px but the card shows ${visibleWidth}px; place the boxes in at most 3 rows or at most 3 columns`
  ];
};

const checkAtWidth = (diagram: ChatDiagram, containerWidth: number): string[] => {
  const isCompact = isCompactChatWidth(containerWidth);
  const layout = layoutChatDiagram(diagram, isCompact);
  return [
    ...checkFlowGeometry(layout.nodes, diagram.edges, { width: layout.width, height: layout.height }),
    ...checkSideScroll(layout.width, isCompact, containerWidth)
  ];
};

export function checkChatDiagramLayout(diagram: ChatDiagram, containerWidths = chatContainerWidths): string[] {
  return [...new Set(containerWidths.flatMap((containerWidth) => checkAtWidth(diagram, containerWidth)))];
}
