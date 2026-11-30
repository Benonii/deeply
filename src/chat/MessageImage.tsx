import { useState } from 'react';

import type { CSSProperties } from 'react';
import type { ChatImageView } from '../types';

interface MessageImageProps {
  image: ChatImageView;
  onOpen: () => void;
}

function readRatioStyle(image: ChatImageView): CSSProperties | undefined {
  if (!image.size) return undefined;
  return { '--image-ratio': image.size.width / image.size.height } as CSSProperties;
}

export const MessageImage = ({ image, onOpen }: MessageImageProps) => {
  const [isLoaded, setIsLoaded] = useState(false);
  return (
    <button
      type="button"
      className={`chat-image${isLoaded ? ' is-loaded' : ''}`}
      style={readRatioStyle(image)}
      onClick={onOpen}
      aria-label={`Open ${image.alt}`}
    >
      <img src={image.url} alt={image.alt} decoding="async" onLoad={() => setIsLoaded(true)} />
    </button>
  );
};
