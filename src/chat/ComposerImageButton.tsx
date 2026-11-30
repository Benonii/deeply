import { ComposerPrimitive } from '@assistant-ui/react';

import { useIsImageLimitReached } from './imageHooks';
import { PaneIcon } from './PaneIcon';

export const ComposerImageButton = () => {
  const isLimitReached = useIsImageLimitReached();
  return (
    <ComposerPrimitive.AddAttachment
      className="chat-image-add"
      disabled={isLimitReached}
      aria-label="Attach images"
      title="Attach images"
    >
      <PaneIcon name="image" />
    </ComposerPrimitive.AddAttachment>
  );
};
