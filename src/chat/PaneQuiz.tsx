import { listAttemptedQuestions } from '../../convex/lib/quiz';
import { PaneQuizDone } from './PaneQuizDone';
import { PaneQuizQuestion } from './PaneQuizQuestion';
import { usePaneQuiz } from './paneQuizHooks';
import { readResultChoices } from './paneQuizResult';

import type { ModulePack } from '../../convex/lib/courseSchema';
import type { QuizResult } from '../../convex/lib/types';
import type { PaneQuizNextModule } from '../types';

interface PaneQuizProps {
  chatId: string;
  courseId: string;
  pack: ModulePack;
  latestResult: QuizResult | null;
  nextModule: PaneQuizNextModule | null;
  onOpenModule: (moduleId: string) => void;
  onSent: () => void;
  onBack: () => void;
}

export const PaneQuiz = ({
  chatId,
  courseId,
  pack,
  latestResult,
  nextModule,
  onOpenModule,
  onSent,
  onBack
}: PaneQuizProps) => {
  const quiz = usePaneQuiz({ chatId, courseId, pack, latestResult, onSent });
  const { questions, index, submitState } = quiz;
  const question = questions[index];
  const isLast = index === questions.length - 1;
  const doneScore =
    submitState.kind === 'sent'
      ? submitState
      : quiz.shownResult
        ? { ...quiz.shownResult, choices: readResultChoices(quiz.shownResult.answers) }
        : null;
  if (doneScore) {
    return (
      <PaneQuizDone
        moduleNumber={pack.n}
        questions={listAttemptedQuestions(pack, doneScore.choices)}
        choices={doneScore.choices}
        correct={doneScore.correct}
        total={doneScore.total}
        nextModule={nextModule}
        onOpenModule={onOpenModule}
        onRetake={quiz.restart}
        onBack={onBack}
      />
    );
  }
  if (!question) {
    return (
      <div className="pquiz-done">
        <p className="pquiz-note">This module has no quiz.</p>
        <button type="button" className="btn ghost" onClick={onBack}>
          Back to the module
        </button>
      </div>
    );
  }
  const choice = quiz.choices[question.id];
  return (
    <section className="pquiz" aria-label={`Module ${pack.n} quiz`}>
      <header className="pquiz-head">
        <span className="pquiz-kicker">Module {pack.n} quiz</span>
        <span className="pquiz-count">
          Question {index + 1} of {questions.length}
        </span>
        <button type="button" className="link pquiz-leave" onClick={onBack}>
          Back to the module
        </button>
      </header>
      <PaneQuizQuestion
        key={question.id}
        question={question}
        choice={choice}
        onPick={(next) => quiz.pick(question.id, next)}
      />
      <footer className="pquiz-foot">
        <button type="button" className="btn ghost" disabled={index === 0} onClick={() => quiz.goTo(index - 1)}>
          Previous
        </button>
        {isLast ? (
          <button
            type="button"
            className="btn primary"
            disabled={!quiz.isComplete || submitState.kind === 'sending'}
            onClick={quiz.submit}
          >
            {submitState.kind === 'sending' ? 'Sending…' : 'Submit answers'}
          </button>
        ) : (
          <button
            type="button"
            className="btn primary"
            disabled={choice === undefined}
            onClick={() => quiz.goTo(index + 1)}
          >
            Next
          </button>
        )}
      </footer>
      {isLast && !quiz.isComplete && <p className="pquiz-hint">Answer every question to submit.</p>}
      {submitState.kind === 'refused' && (
        <p className="pquiz-hint pquiz-problem" role="alert">
          {submitState.message}
        </p>
      )}
    </section>
  );
};
