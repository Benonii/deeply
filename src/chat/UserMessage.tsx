import { MessagePrimitive } from '@assistant-ui/react';

import { useHasMessageBubble } from './imageHooks';
import { MessageImages } from './MessageImages';
import { SentQuote } from './SentQuote';

const USER_PARTS = { data: { by_name: { quote: SentQuote } } };

export const UserMessage = () => {
  const hasBubble = useHasMessageBubble();
  return (
    <MessagePrimitive.Root className="chat-row chat-row-user">
      <MessageImages />
      {hasBubble && (
        <div className="chat-said" data-aui-quote-selectable="false">
          <MessagePrimitive.Parts components={USER_PARTS} />
        </div>
      )}
    </MessagePrimitive.Root>
  );
};
