import { Check, X } from 'lucide-react';

import { readOptionLetter } from '../../convex/lib/quiz';
import { Inline } from '../engine/md';

import type { QuizQuestion } from '../../convex/lib/types';

interface PaneQuizSummaryItemProps {
  question: QuizQuestion;
  number: number;
  choice: number;
}

export const PaneQuizSummaryItem = ({ question, number, choice }: PaneQuizSummaryItemProps) => {
  const isCorrect = choice === question.answer;
  const pickedOption = question.options[choice];
  return (
    <li className={`pquiz-item ${isCorrect ? 'is-right' : 'is-wrong'}`}>
      <span className="pquiz-item-mark" role="img" aria-label={isCorrect ? 'Right' : 'Wrong'}>
        {isCorrect ? <Check size={15} aria-hidden /> : <X size={15} aria-hidden />}
      </span>
      <div className="pquiz-item-body">
        <p className="pquiz-item-question">
          <span className="pquiz-item-number">Q{number}</span> <Inline text={question.question} />
        </p>
        {!isCorrect && pickedOption !== undefined && (
          <p className="pquiz-item-line pquiz-item-picked">
            Your answer: {readOptionLetter(choice)}. <Inline text={pickedOption} />
          </p>
        )}
        <p className="pquiz-item-line">
          {isCorrect ? 'Answer' : 'Right answer'}: {readOptionLetter(question.answer)}.{' '}
          <Inline text={question.options[question.answer] ?? ''} />
        </p>
        {!isCorrect && (
          <p className="pquiz-item-explain">
            <Inline text={question.explain} />
          </p>
        )}
      </div>
    </li>
  );
};
