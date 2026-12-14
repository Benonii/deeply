import { useAui, useAuiState } from '@assistant-ui/react';
import { FileText } from 'lucide-react';

import { usePaneControl } from './paneControl';

export const MAKE_BRIEF_REQUEST = 'Make a brief on this.';

export const MakeBriefAction = () => {
  const aui = useAui();
  const { activeRow } = usePaneControl();
  const hasSources = useAuiState((state) => state.message.parts.some((part) => part.type === 'source'));
  const isLast = useAuiState((state) => state.message.isLast);
  if (!hasSources || !isLast || activeRow?.courseId || activeRow?.requestId || activeRow?.briefId) return null;
  const makeBrief = () => aui.thread().append({ role: 'user', content: [{ type: 'text', text: MAKE_BRIEF_REQUEST }] });
  return (
    <button className="chat-action chat-action-labelled" type="button" onClick={makeBrief}>
      <FileText size={14} aria-hidden />
      <span>Make a brief</span>
    </button>
  );
};
