import { ArrowUpRight, Workflow } from 'lucide-react';
import { useMemo } from 'react';

import { isCompactChatWidth, layoutChatDiagram, measureSmallestDiagramWidth } from '../../convex/chat/diagramLayout';
import { usePaneControl } from './paneControl';
import { useContainerWidth } from './useContainerWidth';
import { Flow } from '../engine/kit';

import type { CSSProperties } from 'react';
import type { ToolCallMessagePartProps } from '@assistant-ui/react';
import type { ChatDiagram, DrawDiagramOutcome } from '../../convex/lib/types';

const DiagramDrawing = () => (
  <div className="chat-diagram-drawing" role="status">
    Drawing a diagram…
  </div>
);

export function DrawnDiagram({ diagram }: { diagram: ChatDiagram }) {
  const { containerReference, containerWidth } = useContainerWidth();
  const isCompact = containerWidth !== null && isCompactChatWidth(containerWidth);
  const layout = useMemo(() => layoutChatDiagram(diagram, isCompact), [diagram, isCompact]);
  const canvasStyle = {
    '--diagram-canvas-width': `${layout.width}px`,
    '--diagram-smallest-width': `${measureSmallestDiagramWidth(layout.width, isCompact)}px`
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
  const { openDiagram } = usePaneControl();
  if (status.type === 'running') return <DiagramDrawing />;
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
