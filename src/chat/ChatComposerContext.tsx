import type { ExplainBackPrompt } from '../../convex/lib/types';
import type { PaneReading } from '../types';

interface ChatComposerContextProps {
  reading: PaneReading | null;
  explainBack: ExplainBackPrompt | null;
  onSkipExplainBack: () => void;
}

export const ChatComposerContext = ({ reading, explainBack, onSkipExplainBack }: ChatComposerContextProps) => {
  if (explainBack) {
    return (
      <p className="chat-context">
        <span>Your next message is your explain-back answer for module {explainBack.moduleNumber}.</span>
        <button type="button" className="chat-context-skip" onClick={onSkipExplainBack}>
          Ask something else
        </button>
      </p>
    );
  }
  if (!reading) return null;
  return (
    <p className="chat-context">
      <span>Reading: {reading.label}</span>
    </p>
  );
};
