import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ComposerPrimitive, useAui } from '@assistant-ui/react';

import { useMediaQuery } from '../lib/hooks';
import { CHAT_CAMERA_ACCEPT, CHAT_CAMERA_CAPTURE } from './chatImages';
import { useIsImageLimitReached } from './imageHooks';
import { PaneIcon } from './PaneIcon';
import { useDismissCard } from './selectionHooks';

import type { ChangeEvent } from 'react';

const TOUCH_POINTER_QUERY = '(pointer: coarse)';

const PDF_ACCEPT = 'application/pdf,.pdf';

interface ComposerAttachMenuProps {
  onChoosePDF: (file: File) => void;
}

export const ComposerAttachMenu = ({ onChoosePDF }: ComposerAttachMenuProps) => {
  const aui = useAui();
  const isLimitReached = useIsImageLimitReached();
  const isTouchDevice = useMediaQuery(TOUCH_POINTER_QUERY);
  const [isOpen, setIsOpen] = useState(false);
  const menuID = useId();
  const rootReference = useRef<HTMLDivElement>(null);
  const listReference = useRef<HTMLDivElement>(null);
  const cameraReference = useRef<HTMLInputElement>(null);
  const pdfReference = useRef<HTMLInputElement>(null);
  const closeMenu = useCallback(() => setIsOpen(false), []);
  useDismissCard(rootReference, closeMenu);

  useEffect(() => {
    if (isOpen) listReference.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus();
  }, [isOpen]);

  const takePhoto = () => {
    cameraReference.current?.click();
    closeMenu();
  };
  const pickPDF = () => {
    pdfReference.current?.click();
    closeMenu();
  };
  const openPickedPDF = (event: ChangeEvent<HTMLInputElement>) => {
    const pickedFile = event.target.files?.[0];
    event.target.value = '';
    if (pickedFile) onChoosePDF(pickedFile);
  };
  const addPhotos = (event: ChangeEvent<HTMLInputElement>) => {
    const photos = [...(event.target.files ?? [])];
    event.target.value = '';
    for (const photo of photos) void aui.composer.addAttachment(photo).catch(() => undefined);
  };

  return (
    <div className="chat-attach" ref={rootReference}>
      <button
        type="button"
        className="chat-image-add"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={menuID}
        aria-label="Add images or a PDF"
        title="Add images or a PDF"
        onClick={() => setIsOpen(!isOpen)}
      >
        <PaneIcon name="plus" />
      </button>
      <div className="chat-attach-menu" id={menuID} role="menu" ref={listReference} hidden={!isOpen}>
        {isTouchDevice && (
          <button
            type="button"
            className="chat-attach-item"
            role="menuitem"
            disabled={isLimitReached}
            onClick={takePhoto}
          >
            <PaneIcon name="camera" />
            <span>Take photo</span>
          </button>
        )}
        <ComposerPrimitive.AddAttachment
          className="chat-attach-item"
          role="menuitem"
          disabled={isLimitReached}
          onClick={closeMenu}
        >
          <PaneIcon name="image" />
          <span>Choose image</span>
        </ComposerPrimitive.AddAttachment>
        <button type="button" className="chat-attach-item" role="menuitem" onClick={pickPDF}>
          <PaneIcon name="file" />
          <span>Build a course from a PDF</span>
        </button>
      </div>
      <input
        ref={cameraReference}
        className="chat-camera-input"
        type="file"
        accept={CHAT_CAMERA_ACCEPT}
        capture={CHAT_CAMERA_CAPTURE}
        hidden
        tabIndex={-1}
        aria-hidden
        onChange={addPhotos}
      />
      <input
        ref={pdfReference}
        type="file"
        accept={PDF_ACCEPT}
        hidden
        tabIndex={-1}
        aria-hidden
        onChange={openPickedPDF}
      />
    </div>
  );
};
