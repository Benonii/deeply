import { ArrowUpRight, FileText } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { usePaneControl } from './paneControl';

import type { ToolCallMessagePartProps } from '@assistant-ui/react';
import type { WriteBriefOutcome } from '../../convex/lib/types';

interface BriefDraftInput {
  title?: string;
}

export const BriefToolCard = ({
  args,
  result,
  status
}: ToolCallMessagePartProps<BriefDraftInput, WriteBriefOutcome>) => {
  const { openBrief } = usePaneControl();
  const wasRunning = useRef(status.type === 'running');
  const savedBriefId = result?.kind === 'saved' ? result.briefId : null;
  useEffect(() => {
    if (status.type === 'running') {
      wasRunning.current = true;
      return;
    }
    if (wasRunning.current && savedBriefId && openBrief) {
      wasRunning.current = false;
      openBrief(savedBriefId);
    }
  }, [status.type, savedBriefId, openBrief]);
  if (status.type === 'running')
    return (
      <div className="chat-diagram-drawing" role="status">
        Writing a brief…
      </div>
    );
  if (result?.kind !== 'saved') return null;
  const title = result.title || args.title || 'Brief';
  const content = (
    <>
      <span className="chat-diagram-row-icon" aria-hidden>
        <FileText size={16} strokeWidth={1.75} />
      </span>
      <span className="chat-diagram-row-text">
        <span className="chat-diagram-row-title">{title}</span>
        <span className="chat-diagram-row-kind">Brief</span>
      </span>
    </>
  );
  if (!openBrief) return <div className="chat-diagram-row">{content}</div>;
  return (
    <button type="button" className="chat-diagram-row" onClick={() => openBrief(result.briefId)}>
      {content}
      <span className="chat-diagram-row-open" aria-hidden>
        <ArrowUpRight size={16} strokeWidth={1.75} />
      </span>
    </button>
  );
};
