import { ActionBarPrimitive, MessagePrimitive } from '@assistant-ui/react';

import { ChatReplyError } from './ChatReplyError';
import { CopyReplyButton } from './CopyReplyButton';
import { MessageSources } from './MessageSources';
import { ASSISTANT_PARTS } from './parts';

export const AssistantMessage = () => (
  <MessagePrimitive.Root className="chat-row chat-row-assistant">
    <div className="chat-reply">
      <MessagePrimitive.Parts components={ASSISTANT_PARTS} />
      <MessageSources />
      <ChatReplyError />
      <ActionBarPrimitive.Root className="chat-actions" hideWhenRunning>
        <CopyReplyButton />
      </ActionBarPrimitive.Root>
    </div>
  </MessagePrimitive.Root>
);
