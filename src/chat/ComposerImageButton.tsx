import { ComposerPrimitive } from '@assistant-ui/react';

import { useMediaQuery } from '../lib/hooks';
import { ComposerAttachMenu } from './ComposerAttachMenu';
import { useIsImageLimitReached } from './imageHooks';
import { PaneIcon } from './PaneIcon';

const TOUCH_POINTER_QUERY = '(pointer: coarse)';

export const ComposerImageButton = () => {
  const isLimitReached = useIsImageLimitReached();
  const isTouchDevice = useMediaQuery(TOUCH_POINTER_QUERY);
  if (isTouchDevice) return <ComposerAttachMenu isDisabled={isLimitReached} />;
  return (
    <ComposerPrimitive.AddAttachment
      className="chat-image-add"
      disabled={isLimitReached}
      aria-label="Attach images"
      title="Attach images"
    >
      <PaneIcon name="plus" />
    </ComposerPrimitive.AddAttachment>
  );
};
