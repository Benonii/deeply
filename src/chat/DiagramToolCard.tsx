import { ArrowUpRight, Workflow } from 'lucide-react';
import { useMemo } from 'react';

import { completeDiagram } from '../../convex/chat/diagramCompletion';
import { layoutChatDiagram } from '../../convex/chat/diagramLayout';
import { stripDiagramMarkers } from './diagramMarkers';
import { usePaneControl } from './paneControl';
import { useContainerWidth } from './useContainerWidth';
import { Flow } from '../engine/kit';

import type { ToolCallMessagePartProps } from '@assistant-ui/react';
import type { ChatDiagram, DrawableDiagram, DrawDiagramOutcome } from '../../convex/lib/types';

const WIDTH_STEP = 16;

const DiagramDrawing = () => (
  <div className="chat-diagram-drawing" role="status">
    Drawing a diagram…
  </div>
);

export function DrawnDiagram({ diagram }: { diagram: DrawableDiagram }) {
  const { containerReference, containerWidth } = useContainerWidth();
  const layoutWidth = containerWidth === null ? null : Math.floor(containerWidth / WIDTH_STEP) * WIDTH_STEP;
  const layout = useMemo(
    () => (layoutWidth === null ? null : layoutChatDiagram(diagram, layoutWidth)),
    [diagram, layoutWidth]
  );
  return (
    <div className="chat-diagram" ref={containerReference}>
      {layout === null ? (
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
          joinsPlainArrows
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
  const isDrawn = status.type !== 'running' && result?.kind === 'drawn';
  const diagram = useMemo(() => (isDrawn ? stripDiagramMarkers(completeDiagram(args)) : null), [args, isDrawn]);
  if (status.type === 'running') return <DiagramDrawing />;
  if (diagram === null) return null;
  if (!openDiagram) return <DrawnDiagram diagram={diagram} />;
  return (
    <button type="button" className="chat-diagram-row" onClick={() => openDiagram(diagram)}>
      <span className="chat-diagram-row-icon" aria-hidden>
        <Workflow size={16} strokeWidth={1.75} />
      </span>
      <span className="chat-diagram-row-text">
        <span className="chat-diagram-row-title">{diagram.title}</span>
        <span className="chat-diagram-row-kind">Diagram</span>
      </span>
      <span className="chat-diagram-row-open" aria-hidden>
        <ArrowUpRight size={16} strokeWidth={1.75} />
      </span>
    </button>
  );
};
