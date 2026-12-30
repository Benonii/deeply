import type { PaletteEntry } from '../types';

interface PaletteOptionProps {
  id: string;
  entry: PaletteEntry;
  isActive: boolean;
  keys: string[];
  onChoose: () => void;
  onRun: () => void;
}

export const PaletteOption = ({ id, entry, isActive, keys, onChoose, onRun }: PaletteOptionProps) => (
  <div
    id={id}
    className="palette-option"
    role="option"
    aria-selected={isActive}
    tabIndex={-1}
    onMouseMove={isActive ? undefined : onChoose}
    onClick={onRun}
  >
    <entry.Icon className="palette-icon" size={16} strokeWidth={1.75} aria-hidden />
    <span className="palette-title">{entry.title}</span>
    {entry.detail && <span className="palette-detail">{entry.detail}</span>}
    {keys.length > 0 && (
      <span className="palette-keys">
        {keys.map((key) => (
          <kbd key={key}>{key}</kbd>
        ))}
      </span>
    )}
  </div>
);
