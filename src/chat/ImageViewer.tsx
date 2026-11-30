import { useEffect, useRef, useState } from 'react';

import { readWrappedIndex } from './chatImages';
import { useSwipe } from './imageHooks';
import { PaneIcon } from './PaneIcon';

import type { KeyboardEvent, MouseEvent } from 'react';
import type { ChatImageView } from '../types';

interface ImageViewerProps {
  images: ChatImageView[];
  startIndex: number;
  onClose: () => void;
}

const STEP_KEYS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };

function isOnImageOrControl(target: EventTarget): boolean {
  return target instanceof Element && target.closest('img, button') !== null;
}

export const ImageViewer = ({ images, startIndex, onClose }: ImageViewerProps) => {
  const dialogReference = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(startIndex);
  const step = (direction: number) => setIndex((current) => readWrappedIndex(current + direction, images.length));
  const { onPointerDown, onPointerUp, hasSwipedReference } = useSwipe(step);
  const image = images[index] ?? images[0];
  const hasMany = images.length > 1;

  useEffect(() => {
    dialogReference.current?.showModal();
  }, []);

  const close = () => dialogReference.current?.close();
  const stepWithKeys = (event: KeyboardEvent) => {
    const direction = STEP_KEYS[event.key];
    if (!direction || !hasMany) return;
    event.preventDefault();
    step(direction);
  };
  const closeOutside = (event: MouseEvent) => {
    if (hasSwipedReference.current || isOnImageOrControl(event.target)) return;
    close();
  };

  return (
    <dialog
      ref={dialogReference}
      className="chat-viewer"
      aria-label="Images"
      onClose={onClose}
      onKeyDown={stepWithKeys}
      onClick={closeOutside}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
    >
      <div className="chat-viewer-top">
        <span>{hasMany ? `${index + 1} of ${images.length}` : ''}</span>
        <button type="button" className="chat-viewer-close" onClick={close} aria-label="Close">
          <PaneIcon name="close" />
        </button>
      </div>
      <div className="chat-viewer-stage">
        <img className="chat-viewer-image" key={image.url} src={image.url} alt={image.alt} draggable={false} />
        {hasMany && (
          <>
            <button
              type="button"
              className="chat-viewer-step is-previous"
              onClick={() => step(-1)}
              aria-label="Previous image"
            >
              <PaneIcon name="previous" />
            </button>
            <button type="button" className="chat-viewer-step is-next" onClick={() => step(1)} aria-label="Next image">
              <PaneIcon name="next" />
            </button>
          </>
        )}
      </div>
      <div className="chat-viewer-foot">
        {hasMany && (
          <div className="chat-viewer-dots" aria-hidden>
            {images.map((dotImage, dotIndex) => (
              <i key={dotImage.url} className={dotIndex === index ? 'is-current' : undefined} />
            ))}
          </div>
        )}
        <p className="chat-viewer-caption" aria-live="polite">
          {image.caption ?? image.alt}
        </p>
      </div>
    </dialog>
  );
};
