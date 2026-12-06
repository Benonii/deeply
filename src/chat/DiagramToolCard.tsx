import { ArrowUpRight, Workflow } from 'lucide-react';
import { useMemo } from 'react';

import { placeDiagramNodes } from '../../convex/chat/diagramLayout';
import { usePaneControl } from './paneControl';
import { useContainerWidth } from './useContainerWidth';
import { Flow } from '../engine/kit';
import { layoutFlow } from '../../convex/lib/flowLayout';

import type { CSSProperties } from 'react';
import type { ToolCallMessagePartProps } from '@assistant-ui/react';
import type { ChatDiagram, DrawDiagramOutcome, PlacedDiagramNode } from '../../convex/lib/types';
import type { DiagramGridNode } from '../types';

const COMPACT_WIDTH = 560;

const COMPACT_SMALLEST_SCALE = 0.68;

function toGridNodes(placedNodes: PlacedDiagramNode[], isTransposed: boolean): DiagramGridNode[] {
  return placedNodes.map((node) => ({
    id: node.id,
    label: node.label,
    ...(node.sub ? { sub: node.sub } : {}),
    ...(node.tone ? { tone: node.tone } : {}),
    col: isTransposed ? node.row : node.column,
    row: isTransposed ? node.column : node.row
  }));
}

function layoutDiagram(diagram: ChatDiagram, isCompact: boolean) {
  const placedNodes = placeDiagramNodes(diagram);
  const sideways = layoutFlow(toGridNodes(placedNodes, false), diagram.edges, 0);
  if (!isCompact) return sideways;
  const upright = layoutFlow(toGridNodes(placedNodes, true), diagram.edges, 0);
  return upright.width < sideways.width ? upright : sideways;
}

const DiagramDrawing = () => (
  <div className="chat-diagram-drawing" role="status">
    Drawing a diagram…
  </div>
);

export function DrawnDiagram({ diagram }: { diagram: ChatDiagram }) {
  const { containerReference, containerWidth } = useContainerWidth();
  const isCompact = containerWidth !== null && containerWidth < COMPACT_WIDTH;
  const layout = useMemo(() => layoutDiagram(diagram, isCompact), [diagram, isCompact]);
  const canvasStyle = {
    '--diagram-canvas-width': `${layout.width}px`,
    '--diagram-smallest-width': isCompact ? `${Math.round(layout.width * COMPACT_SMALLEST_SCALE)}px` : '0px'
  } as CSSProperties;
  return (
    <div className="chat-diagram" ref={containerReference} style={canvasStyle}>
      {containerWidth === null ? (
        <DiagramDrawing />
      ) : (
        <Flow
          title={diagram.title}
          nodes={layout.nodes}
          edges={diagram.edges}
          steps={diagram.steps}
          width={layout.width}
          height={layout.height}
          caption={diagram.caption}
          showsActions={false}
          selectsStepOnNodeTap
        />
      )}
    </div>
  );
}

export const DiagramToolCard = ({
  args,
  result,
  status
}: ToolCallMessagePartProps<ChatDiagram, DrawDiagramOutcome>) => {
  if (status.type === 'running') return <DiagramDrawing />;
  const { openDiagram } = usePaneControl();
  if (result?.kind !== 'drawn') return null;
  if (!openDiagram) return <DrawnDiagram diagram={args} />;
  return (
    <button type="button" className="chat-diagram-row" onClick={() => openDiagram(args)}>
      <span className="chat-diagram-row-icon" aria-hidden>
        <Workflow size={16} strokeWidth={1.75} />
      </span>
      <span className="chat-diagram-row-text">
        <span className="chat-diagram-row-title">{args.title}</span>
        <span className="chat-diagram-row-kind">Diagram</span>
      </span>
      <span className="chat-diagram-row-open" aria-hidden>
        <ArrowUpRight size={16} strokeWidth={1.75} />
      </span>
    </button>
  );
};
