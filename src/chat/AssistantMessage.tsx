import { ActionBarPrimitive, MessagePrimitive } from '@assistant-ui/react';
import { Check, Copy } from 'lucide-react';

import { ChatReplyError } from './ChatReplyError';
import { MakeBriefAction } from './MakeBriefAction';
import { MessageSources } from './MessageSources';
import { ASSISTANT_PARTS } from './parts';

export const AssistantMessage = () => (
  <MessagePrimitive.Root className="chat-row chat-row-assistant">
    <div className="chat-reply">
      <MessagePrimitive.Parts components={ASSISTANT_PARTS} />
      <MessageSources />
      <ChatReplyError />
      <ActionBarPrimitive.Root className="chat-actions" hideWhenRunning>
        <ActionBarPrimitive.Copy className="chat-action" aria-label="Copy reply" title="Copy reply">
          <Copy className="chat-action-copy" size={14} aria-hidden />
          <Check className="chat-action-copied" size={14} aria-hidden />
        </ActionBarPrimitive.Copy>
        <MakeBriefAction />
      </ActionBarPrimitive.Root>
    </div>
  </MessagePrimitive.Root>
);
