import type { QuizHost } from '../types';

interface CheckYourselfRowProps {
  quiz: QuizHost;
  moduleId: string;
}

function describeQuestionCount(count: number): string {
  return count === 1 ? '1 question' : `${count} questions`;
}

export const CheckYourselfRow = ({ quiz, moduleId }: CheckYourselfRowProps) => (
  <div className="learn-row reveal">
    <div className="learn-row-text">
      <span className="learn-row-title">Check yourself</span>
      <span className="learn-row-note">
        {describeQuestionCount(quiz.questionCount(moduleId))}, here in the pane. The chat reviews your answers when you
        finish.
      </span>
    </div>
    <button type="button" className="btn ghost learn-row-button" onClick={() => quiz.openQuiz(moduleId)}>
      Take the quiz
    </button>
  </div>
);
