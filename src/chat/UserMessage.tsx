import { MessagePrimitive } from '@assistant-ui/react';

import { useHasMessageBubble } from './imageHooks';
import { MessageImages } from './MessageImages';

export const UserMessage = () => {
  const hasBubble = useHasMessageBubble();
  return (
    <MessagePrimitive.Root className="chat-row chat-row-user">
      <MessageImages />
      {hasBubble && (
        <div className="chat-said">
          <MessagePrimitive.Quote>
            {({ text }) => <blockquote className="chat-quote">{text}</blockquote>}
          </MessagePrimitive.Quote>
          <MessagePrimitive.Parts />
        </div>
      )}
    </MessagePrimitive.Root>
  );
};
