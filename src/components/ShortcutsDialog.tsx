import { X } from 'lucide-react';
import { useId } from 'react';

import { isAppleComputer, useIsAppleComputer } from '../lib/shortcutHooks';
import { SHORTCUTS, listShortcutKeys, matchShortcut } from '../lib/shortcuts';
import { useModalDialog } from '../lib/useModalDialog';
import './shortcuts.css';

import type { KeyboardEvent, MouseEvent } from 'react';
import type { ShortcutPlace } from '../types';

interface ShortcutsDialogProps {
  onClose: () => void;
}

const PLACES: ShortcutPlace[] = ['Anywhere', 'In a course'];

export const ShortcutsDialog = ({ onClose }: ShortcutsDialogProps) => {
  const { dialogReference, close, keepEscapeInside } = useModalDialog();
  const titleID = useId();
  const isApple = useIsAppleComputer();
  const closeOnShortcut = (event: KeyboardEvent<HTMLDialogElement>) => {
    keepEscapeInside(event);
    if (event.repeat || matchShortcut(event.nativeEvent, isAppleComputer()) !== 'show-shortcuts') return;
    event.preventDefault();
    close();
  };
  const closeOnBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) close();
  };
  return (
    <dialog
      ref={dialogReference}
      className="shortcuts"
      aria-labelledby={titleID}
      onClose={onClose}
      onKeyDown={closeOnShortcut}
      onClick={closeOnBackdrop}
    >
      <div className="shortcuts-body">
        <header className="shortcuts-head">
          <h2 className="shortcuts-title" id={titleID}>
            Keyboard shortcuts
          </h2>
          <button className="shortcuts-close" type="button" aria-label="Close" onClick={close}>
            <X size={16} strokeWidth={1.75} aria-hidden />
          </button>
        </header>
        {PLACES.map((place) => (
          <section key={place} aria-label={place}>
            <h3 className="shortcuts-place">{place}</h3>
            <dl className="shortcuts-list">
              {SHORTCUTS.filter((shortcut) => shortcut.place === place).map(({ id, label }) => (
                <div key={id} className="shortcuts-row">
                  <dt>{label}</dt>
                  <dd>
                    {listShortcutKeys(id, isApple).map((key) => (
                      <kbd key={key}>{key}</kbd>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </dialog>
  );
};
