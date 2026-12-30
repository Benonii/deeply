import { DrawnTable } from './DrawnTable';
import { stripTableMarkers } from './tableText';

import type { ToolCallMessagePartProps } from '@assistant-ui/react';
import type { ChatTable, DrawDiagramOutcome } from '../../convex/lib/types';

export const TableToolCard = ({ args, result, status }: ToolCallMessagePartProps<ChatTable, DrawDiagramOutcome>) => {
  if (status.type === 'running')
    return (
      <div className="chat-diagram-drawing" role="status">
        Drawing a table…
      </div>
    );
  if (result?.kind !== 'drawn') return null;
  return <DrawnTable table={stripTableMarkers(args)} />;
};
