import { Check, X } from 'lucide-react';
import type { QuizReviewItem } from '../../convex/lib/types';

interface QuizReviewItemRowProps {
  reviewItem: QuizReviewItem;
  number: number;
  onReread: (sectionId: string) => void;
}

export const QuizReviewItemRow = ({ reviewItem, number, onReread }: QuizReviewItemRowProps) => (
  <li className={`lcard-item ${reviewItem.isCorrect ? 'is-right' : 'is-wrong'}`}>
    <span className="lcard-item-head">
      <span className="lcard-mark" role="img" aria-label={reviewItem.isCorrect ? 'Right' : 'Wrong'}>
        {reviewItem.isCorrect ? <Check size={14} aria-hidden /> : <X size={14} aria-hidden />}
      </span>
      Q{number} · {reviewItem.question}
    </span>
    {!reviewItem.isCorrect && (
      <span className="lcard-item-body">
        You picked {reviewItem.pickedLetter}, “{reviewItem.pickedAnswer}”. The answer is {reviewItem.correctLetter}, “
        {reviewItem.correctAnswer}
        ”. {reviewItem.explain}{' '}
        <button type="button" className="lcard-link" onClick={() => onReread(reviewItem.sectionId)}>
          Reread “{reviewItem.sectionTitle}”
        </button>
      </span>
    )}
  </li>
);
