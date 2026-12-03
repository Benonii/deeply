import { ActionBarPrimitive, ErrorPrimitive, useAuiState } from '@assistant-ui/react';

import { readReplyNotice } from './replyProblem';

export const ChatReplyError = () => {
  const status = useAuiState((state) => state.message.status);
  const custom = useAuiState((state) => state.message.metadata.custom);
  const problem = readReplyNotice({ status, custom });
  if (!problem) return null;
  return (
    <ErrorPrimitive.Root className="chat-error">
      <span>{problem.message}</span>
      {problem.kind === 'cut off' && (
        <ActionBarPrimitive.Reload className="chat-action chat-error-retry">Retry</ActionBarPrimitive.Reload>
      )}
    </ErrorPrimitive.Root>
  );
};
