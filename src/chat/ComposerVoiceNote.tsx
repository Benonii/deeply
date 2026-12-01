import type { VoiceNote } from '../types';

interface ComposerVoiceNoteProps {
  note: VoiceNote | null;
  onRetry: () => void;
}

export const ComposerVoiceNote = ({ note, onRetry }: ComposerVoiceNoteProps) => (
  <p className={`chat-composer-note${note?.kind === 'error' ? ' is-error' : ''}`} aria-live="polite">
    {note?.message}
    {note?.canRetry && (
      <button type="button" className="chat-voice-retry" onClick={onRetry}>
        Try again
      </button>
    )}
  </p>
);
