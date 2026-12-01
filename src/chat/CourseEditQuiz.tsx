import { joinWithAnd } from '../../convex/edits/changeSummary';
import { diffProse } from '../../convex/edits/proseDiff';
import { CourseEditField } from './CourseEditField';
import { CourseEditQuizOptions } from './CourseEditQuizOptions';
import { readOptionLetter } from './courseEdits';
import { CourseEditWords } from './CourseEditWords';

import type { QuizQuestionChange } from '../../convex/edits/types';

interface CourseEditQuizProps {
  change: QuizQuestionChange;
}

export const CourseEditQuiz = ({ change: { before, after } }: CourseEditQuizProps) => {
  const isOptionsChanged = before.options.join('\n') !== after.options.join('\n');
  const isAnswerMoved = before.answer !== after.answer;
  const isExplanationChanged = before.explanation !== after.explanation;
  const unchanged = [isOptionsChanged || isAnswerMoved ? '' : 'options', isExplanationChanged ? '' : 'explanation'];
  const unchangedFields = unchanged.filter((field) => field.length > 0);
  return (
    <div className="cedit-diff">
      <CourseEditField label="Question">
        <CourseEditWords pieces={diffProse(before.question, after.question)} />
      </CourseEditField>
      {(isOptionsChanged || isAnswerMoved) && (
        <CourseEditField label="Options">
          <CourseEditQuizOptions before={before} after={after} />
          {isAnswerMoved && (
            <p className="cedit-answer">
              Right answer <del>{readOptionLetter(before.answer)}</del> <ins>{readOptionLetter(after.answer)}</ins>
            </p>
          )}
        </CourseEditField>
      )}
      {isExplanationChanged && (
        <CourseEditField label="Explanation">
          <CourseEditWords pieces={diffProse(before.explanation, after.explanation)} />
        </CourseEditField>
      )}
      {unchangedFields.length > 0 && <p className="cedit-unchanged">{`Unchanged: ${joinWithAnd(unchangedFields)}`}</p>}
    </div>
  );
};
