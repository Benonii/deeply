import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ComposerPrimitive, useAui } from '@assistant-ui/react';

import { CHAT_CAMERA_ACCEPT, CHAT_CAMERA_CAPTURE } from './chatImages';
import { PaneIcon } from './PaneIcon';
import { useDismissCard } from './selectionHooks';

import type { ChangeEvent } from 'react';

interface ComposerAttachMenuProps {
  isDisabled: boolean;
}

export const ComposerAttachMenu = ({ isDisabled }: ComposerAttachMenuProps) => {
  const aui = useAui();
  const [isOpen, setIsOpen] = useState(false);
  const menuID = useId();
  const rootReference = useRef<HTMLDivElement>(null);
  const listReference = useRef<HTMLDivElement>(null);
  const cameraReference = useRef<HTMLInputElement>(null);
  const closeMenu = useCallback(() => setIsOpen(false), []);
  useDismissCard(rootReference, closeMenu);

  useEffect(() => {
    if (isOpen) listReference.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, [isOpen]);

  const takePhoto = () => {
    cameraReference.current?.click();
    closeMenu();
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
        disabled={isDisabled}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={menuID}
        aria-label="Add images"
        title="Add images"
        onClick={() => setIsOpen(!isOpen)}
      >
        <PaneIcon name="plus" />
      </button>
      <div className="chat-attach-menu" id={menuID} role="menu" ref={listReference} hidden={!isOpen || isDisabled}>
        <button type="button" className="chat-attach-item" role="menuitem" onClick={takePhoto}>
          <PaneIcon name="camera" />
          <span>Take photo</span>
        </button>
        <ComposerPrimitive.AddAttachment className="chat-attach-item" role="menuitem" onClick={closeMenu}>
          <PaneIcon name="image" />
          <span>Choose image</span>
        </ComposerPrimitive.AddAttachment>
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
    </div>
  );
};
