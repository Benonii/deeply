import { Inline } from '../engine/md';
import { readOptionLetter } from '../../convex/lib/quiz';

import type { QuizQuestion } from '../../convex/lib/types';

interface PaneQuizQuestionProps {
  question: QuizQuestion;
  choice: number | undefined;
  onPick: (choice: number) => void;
}

export const PaneQuizQuestion = ({ question, choice, onPick }: PaneQuizQuestionProps) => (
  <fieldset className="pquiz-question">
    <legend className="pquiz-prompt">
      <Inline text={question.question} />
    </legend>
    <div className="check-opts pquiz-opts">
      {question.options.map((option, index) => (
        <button
          key={option}
          type="button"
          className={choice === index ? 'picked' : ''}
          aria-pressed={choice === index}
          onClick={() => onPick(index)}
        >
          <span className="opt-letter">{readOptionLetter(index)}</span>
          <span>
            <Inline text={option} />
          </span>
        </button>
      ))}
    </div>
  </fieldset>
);
