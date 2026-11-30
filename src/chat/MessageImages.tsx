import { useState } from 'react';
import { MessagePrimitive } from '@assistant-ui/react';

import { CHAT_IMAGE_LIMIT } from '../../convex/lib/chatImages';
import { ImageViewer } from './ImageViewer';
import { MessageImage } from './MessageImage';
import { useMessageImages } from './imageHooks';

export const MessageImages = () => {
  const { attachmentIDs, images } = useMessageImages();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  if (images.length === 0) return null;
  return (
    <div className="chat-images" data-count={Math.min(images.length, CHAT_IMAGE_LIMIT)}>
      <MessagePrimitive.Attachments>
        {({ attachment }) => {
          const index = attachmentIDs.indexOf(attachment.id);
          const image = images[index];
          return image ? <MessageImage image={image} onOpen={() => setOpenIndex(index)} /> : null;
        }}
      </MessagePrimitive.Attachments>
      {openIndex !== null && <ImageViewer images={images} startIndex={openIndex} onClose={() => setOpenIndex(null)} />}
    </div>
  );
};
