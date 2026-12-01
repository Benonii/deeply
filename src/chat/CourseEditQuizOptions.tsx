import { diffProse } from '../../convex/edits/proseDiff';
import { CourseEditWords } from './CourseEditWords';
import { readOptionLetter } from './courseEdits';

import type { QuizQuestionFields } from '../../convex/edits/types';

interface CourseEditQuizOptionsProps {
  before: QuizQuestionFields;
  after: QuizQuestionFields;
}

export const CourseEditQuizOptions = ({ before, after }: CourseEditQuizOptionsProps) => {
  const count = Math.max(before.options.length, after.options.length);
  return (
    <ol className="cedit-options">
      {Array.from({ length: count }, (_entry, index) => {
        const oldOption = before.options[index];
        const newOption = after.options[index];
        const isRight = newOption !== undefined && after.answer === index;
        return (
          <li key={readOptionLetter(index)} className={`cedit-option ${isRight ? 'is-right' : ''}`}>
            <span className="cedit-option-letter">{readOptionLetter(index)}</span>
            <CourseEditWords pieces={diffProse(oldOption ?? '', newOption ?? '')} />
            {isRight && <span className="cedit-option-mark">right answer</span>}
          </li>
        );
      })}
    </ol>
  );
};
