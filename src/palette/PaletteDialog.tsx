import { Search } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

import { isAppleComputer, useIsAppleComputer } from '../lib/shortcutHooks';
import { listShortcutKeys, matchShortcut } from '../lib/shortcuts';
import { useModalDialog } from '../lib/useModalDialog';
import { PaletteOption } from './PaletteOption';
import { usePaletteGroups } from './paletteHooks';
import { readNextPosition } from './paletteSearch';
import './palette.css';

import type { KeyboardEvent, MouseEvent } from 'react';
import type { CourseHitsStatus, PaletteCourse, PaletteEntry } from '../types';

interface PaletteDialogProps {
  course: PaletteCourse | null;
  openChatID: string | undefined;
  onAsk: (question: string) => void;
  onClose: () => void;
}

const SEARCH_NOTES: Partial<Record<CourseHitsStatus, string>> = {
  searching: 'Searching inside your courses…',
  rateLimited: 'Searching inside courses is paused for a moment.',
  failed: 'Searching inside courses failed.'
};

export const PaletteDialog = ({ course, openChatID, onAsk, onClose }: PaletteDialogProps) => {
  const { dialogReference, close, keepEscapeInside } = useModalDialog();
  const [searchText, setSearchText] = useState('');
  const [chosenID, setChosenID] = useState<string | null>(null);
  const listReference = useRef<HTMLDivElement>(null);
  const listID = useId();
  const isApple = useIsAppleComputer();
  const { groups, searchStatus } = usePaletteGroups({ searchText, course, openChatID, onAsk });
  const entries = groups.flatMap((group) => group.entries);
  const activePosition = Math.max(
    0,
    entries.findIndex(({ id }) => id === chosenID)
  );
  const activeEntry = entries[activePosition];
  const readOptionID = (entry: PaletteEntry) => `${listID}-${entry.id}`;

  useEffect(() => {
    if (chosenID === null) return;
    listReference.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [chosenID]);

  const runEntry = (entry: PaletteEntry | undefined) => {
    if (!entry) return;
    close();
    entry.run();
  };
  const moveChoice = (step: -1 | 1) =>
    setChosenID(entries[readNextPosition(activePosition, step, entries.length)]?.id ?? null);
  const handleKeys = (event: KeyboardEvent<HTMLDialogElement>) => {
    keepEscapeInside(event);
    if (event.nativeEvent.isComposing) return;
    const isPaletteShortcut = matchShortcut(event.nativeEvent, isAppleComputer()) === 'open-palette';
    const actionsByKey: Record<string, () => void> = {
      ArrowDown: () => moveChoice(1),
      ArrowUp: () => moveChoice(-1),
      Enter: () => runEntry(activeEntry)
    };
    const runKey = isPaletteShortcut ? close : actionsByKey[event.key];
    if (!runKey) return;
    event.preventDefault();
    if (event.repeat && (isPaletteShortcut || event.key === 'Enter')) return;
    runKey();
  };
  const closeOnBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) close();
  };
  const searchNote = SEARCH_NOTES[searchStatus];
  return (
    <dialog
      ref={dialogReference}
      className="palette"
      aria-label="Search and commands"
      onClose={onClose}
      onKeyDown={handleKeys}
      onClick={closeOnBackdrop}
    >
      <div className="palette-body">
        <label className="palette-search">
          <Search size={16} strokeWidth={1.75} aria-hidden />
          <input
            type="text"
            role="combobox"
            aria-label="Search or run a command"
            aria-expanded
            aria-controls={listID}
            aria-activedescendant={activeEntry && readOptionID(activeEntry)}
            aria-autocomplete="list"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            placeholder="Search, ask or run a command"
            value={searchText}
            onChange={(event) => {
              setSearchText(event.target.value);
              setChosenID(null);
              listReference.current?.scrollTo({ top: 0 });
            }}
          />
        </label>
        <div className="palette-list" id={listID} ref={listReference} role="listbox" aria-label="Results">
          {groups.map((group) => (
            <div key={group.title} role="group" aria-label={group.title}>
              <p className="palette-group" aria-hidden>
                {group.title}
              </p>
              {group.entries.map((entry) => (
                <PaletteOption
                  key={entry.id}
                  id={readOptionID(entry)}
                  entry={entry}
                  isActive={entry === activeEntry}
                  keys={entry.shortcutID ? listShortcutKeys(entry.shortcutID, isApple) : []}
                  onChoose={() => setChosenID(entry.id)}
                  onRun={() => runEntry(entry)}
                />
              ))}
            </div>
          ))}
          <p className="palette-note" role="status">
            {searchNote}
          </p>
        </div>
      </div>
    </dialog>
  );
};
