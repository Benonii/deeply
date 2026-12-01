import { ActionBarPrimitive, ErrorPrimitive, useAuiState } from '@assistant-ui/react';

import { readReplyProblem } from './replyProblem';

export const ChatReplyError = () => {
  const status = useAuiState((state) => state.message.status);
  const error = status?.type === 'incomplete' && status.reason === 'error' ? status.error : undefined;
  const problem = readReplyProblem(error);
  return (
    <ErrorPrimitive.Root className="chat-error">
      <span>{problem.message}</span>
      {problem.kind === 'cut off' && (
        <ActionBarPrimitive.Reload className="chat-action chat-error-retry">Retry</ActionBarPrimitive.Reload>
      )}
    </ErrorPrimitive.Root>
  );
};
