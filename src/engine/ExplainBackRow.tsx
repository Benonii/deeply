import { ExplainBackPoints } from './ExplainBackPoints';
import { readSavedExplainBack, readStatusLabel } from './explainBackStatus';
import { useLesson } from './lesson';
import { Inline } from './md';

import type { ExplainBackBlockData } from '../types';

interface ExplainBackRowProps {
  onAnswer: (subjectId: string) => void;
  block: ExplainBackBlockData;
  subjectId: string;
}

export const ExplainBackRow = ({ onAnswer, block, subjectId }: ExplainBackRowProps) => {
  const { activityBySubject } = useLesson();
  const { savedAnswer, grade, metCount } = readSavedExplainBack(activityBySubject.get(subjectId));
  const statusLabel = readStatusLabel({ isMarking: false, isSaved: savedAnswer !== null, grade, metCount });
  return (
    <div className="learn-row reveal">
      <div className="learn-row-main">
        <div className="learn-row-text">
          <span className="learn-row-title">Explain it back</span>
          <span className="learn-row-note">
            <Inline text={block.prompt} />
          </span>
          {statusLabel && <span className="learn-row-status">{statusLabel}</span>}
        </div>
        <button type="button" className="btn ghost learn-row-button" onClick={() => onAnswer(subjectId)}>
          {savedAnswer ? 'Answer again in the chat' : 'Answer in the chat'}
        </button>
      </div>
      {grade && <ExplainBackPoints rubric={block.rubric} grade={grade} />}
    </div>
  );
};
