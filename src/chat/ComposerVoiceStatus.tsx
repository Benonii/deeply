import { useElapsedSeconds } from './useElapsedSeconds';
import { formatElapsed } from './voiceText';

import type { CSSProperties, RefObject } from 'react';
import type { VoicePhase } from '../types';

interface ComposerVoiceStatusProps {
  phase: VoicePhase;
  startedAt: number;
  levelReference: RefObject<HTMLSpanElement | null>;
  onCancel: () => void;
}

const METER_BAR_WEIGHTS = [0.55, 0.85, 1, 0.75, 0.5];

const PHASE_LABELS: Record<VoicePhase, string> = {
  idle: '',
  starting: '',
  connecting: 'Connecting',
  recording: 'Listening',
  transcribing: 'Transcribing'
};

export const ComposerVoiceStatus = ({ phase, startedAt, levelReference, onCancel }: ComposerVoiceStatusProps) => {
  const elapsedSeconds = useElapsedSeconds(startedAt);
  const isRecording = phase === 'recording';
  return (
    <div className="chat-voice-status" data-phase={phase}>
      {isRecording && (
        <span className="chat-voice-meter" ref={levelReference} aria-hidden>
          {METER_BAR_WEIGHTS.map((weight) => (
            <i key={weight} style={{ '--voice-bar-weight': weight } as CSSProperties} />
          ))}
        </span>
      )}
      <span className="chat-voice-label" role="status">
        {PHASE_LABELS[phase]}
      </span>
      {isRecording && <span className="chat-voice-time">{formatElapsed(elapsedSeconds)}</span>}
      <button type="button" className="chat-voice-cancel" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
};
