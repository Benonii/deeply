import type { LearningHost } from '../types';

interface CheckYourselfRowProps {
  host: LearningHost;
  moduleId: string;
}

function describeQuestionCount(count: number): string {
  return count === 1 ? '1 question' : `${count} questions`;
}

export const CheckYourselfRow = ({ host, moduleId }: CheckYourselfRowProps) => (
  <div className="learn-row reveal">
    <div className="learn-row-text">
      <span className="learn-row-title">Check yourself</span>
      <span className="learn-row-note">
        {describeQuestionCount(host.questionCount(moduleId))}, here in the pane. The chat reviews your answers when you
        finish.
      </span>
    </div>
    <button type="button" className="btn ghost learn-row-button" onClick={() => host.openQuiz(moduleId)}>
      Take the quiz
    </button>
  </div>
);
