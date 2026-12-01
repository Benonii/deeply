import { ActionBarPrimitive, MessagePrimitive } from '@assistant-ui/react';

import { ChatReplyError } from './ChatReplyError';
import { ASSISTANT_PARTS } from './parts';

export const AssistantMessage = () => (
  <MessagePrimitive.Root className="chat-row chat-row-assistant">
    <div className="chat-reply">
      <MessagePrimitive.Parts components={ASSISTANT_PARTS} />
      <MessagePrimitive.Error>
        <ChatReplyError />
      </MessagePrimitive.Error>
      <ActionBarPrimitive.Root className="chat-actions" hideWhenRunning>
        <ActionBarPrimitive.Copy className="chat-action">Copy</ActionBarPrimitive.Copy>
      </ActionBarPrimitive.Root>
    </div>
  </MessagePrimitive.Root>
);
