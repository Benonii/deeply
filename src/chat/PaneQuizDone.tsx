import { PaneQuizNextStep } from './PaneQuizNextStep';
import { PaneQuizScoreRing } from './PaneQuizScoreRing';
import { PaneQuizSummaryItem } from './PaneQuizSummaryItem';
import { readQuizHeadline } from './paneQuizResult';

import type { QuizQuestion } from '../../convex/lib/types';
import type { PaneQuizNextModule } from '../types';

interface PaneQuizDoneProps {
  moduleNumber: number;
  questions: QuizQuestion[];
  choices: Record<string, number>;
  correct: number;
  total: number;
  nextModule: PaneQuizNextModule | null;
  onOpenModule: (moduleId: string) => void;
  onRetake: () => void;
  onBack: () => void;
}

export const PaneQuizDone = ({
  moduleNumber,
  questions,
  choices,
  correct,
  total,
  nextModule,
  onOpenModule,
  onRetake,
  onBack
}: PaneQuizDoneProps) => {
  const isPerfect = correct === total;
  const hasAnswers = questions.some((question) => choices[question.id] !== undefined);
  return (
    <section className="pquiz-done" aria-label={`Module ${moduleNumber} quiz results`}>
      <div className="pquiz-result" role="status">
        <PaneQuizScoreRing correct={correct} total={total} />
        <div className="pquiz-result-text">
          <span className="pquiz-kicker">Module {moduleNumber} quiz</span>
          <p className="pquiz-score">
            {correct} of {total} right
          </p>
          <p className="pquiz-note">{readQuizHeadline(correct, total)}</p>
        </div>
      </div>
      <PaneQuizNextStep
        isPerfect={isPerfect}
        nextModule={nextModule}
        onOpenModule={onOpenModule}
        onRetake={onRetake}
        onBack={onBack}
      />
      {hasAnswers && (
        <ol className="pquiz-summary" aria-label="Your answers">
          {questions.map((question, index) => {
            const choice = choices[question.id];
            if (choice === undefined) return null;
            return <PaneQuizSummaryItem key={question.id} question={question} number={index + 1} choice={choice} />;
          })}
        </ol>
      )}
      <p className="pquiz-hint">Your answers went to the chat, which posts a review of them beside this pane.</p>
    </section>
  );
};
