import { PaneQuizDone } from './PaneQuizDone';
import { PaneQuizQuestion } from './PaneQuizQuestion';
import { usePaneQuiz } from './paneQuizHooks';

import type { ModulePack } from '../../convex/lib/courseSchema';

interface PaneQuizProps {
  chatId: string;
  courseId: string;
  pack: ModulePack;
  onSent: () => void;
  onBack: () => void;
}

export const PaneQuiz = ({ chatId, courseId, pack, onSent, onBack }: PaneQuizProps) => {
  const quiz = usePaneQuiz({ chatId, courseId, pack, onSent });
  const { questions, draft, submitState } = quiz;
  const question = questions[draft.index];
  const isLast = draft.index === questions.length - 1;
  if (submitState.kind === 'sent') {
    return (
      <PaneQuizDone correct={submitState.correct} total={submitState.total} onRetake={quiz.restart} onBack={onBack} />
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
  const choice = draft.choices[question.id];
  return (
    <section className="pquiz" aria-label={`Module ${pack.n} quiz`}>
      <header className="pquiz-head">
        <span className="pquiz-kicker">Module {pack.n} quiz</span>
        <span className="pquiz-count">
          Question {draft.index + 1} of {questions.length}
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
        <button
          type="button"
          className="btn ghost"
          disabled={draft.index === 0}
          onClick={() => quiz.goTo(draft.index - 1)}
        >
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
            onClick={() => quiz.goTo(draft.index + 1)}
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
