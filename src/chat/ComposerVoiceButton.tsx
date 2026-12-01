import { PaneIcon } from './PaneIcon';

import type { VoicePhase } from '../types';

interface ComposerVoiceButtonProps {
  phase: VoicePhase;
  onToggle: () => void;
}

export const ComposerVoiceButton = ({ phase, onToggle }: ComposerVoiceButtonProps) => {
  const isRecording = phase === 'recording';
  const label = isRecording ? 'Stop and transcribe' : 'Dictate with your voice';
  return (
    <button
      type="button"
      className="chat-image-add chat-voice-button"
      data-phase={phase}
      disabled={phase === 'starting' || phase === 'transcribing'}
      aria-pressed={isRecording}
      aria-label={label}
      title={label}
      onClick={onToggle}
    >
      <PaneIcon name={isRecording ? 'stop' : 'microphone'} />
    </button>
  );
};
