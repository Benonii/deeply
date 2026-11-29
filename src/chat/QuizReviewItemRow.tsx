import type { QuizReviewItem } from '../../convex/lib/types';

interface QuizReviewItemRowProps {
  item: QuizReviewItem;
  number: number;
  onReread: (sectionId: string) => void;
}

export const QuizReviewItemRow = ({ item, number, onReread }: QuizReviewItemRowProps) => (
  <li className={`lcard-item ${item.isCorrect ? 'is-right' : 'is-wrong'}`}>
    <span className="lcard-item-head">
      <span className="lcard-mark" role="img" aria-label={item.isCorrect ? 'Right' : 'Wrong'}>
        {item.isCorrect ? '✓' : '✗'}
      </span>
      Q{number} · {item.question}
    </span>
    {!item.isCorrect && (
      <span className="lcard-item-body">
        You picked {item.pickedLetter}, “{item.pickedAnswer}”. The answer is {item.correctLetter}, “{item.correctAnswer}
        ”. {item.explain}{' '}
        <button type="button" className="lcard-link" onClick={() => onReread(item.sectionId)}>
          Reread “{item.sectionTitle}”
        </button>
      </span>
    )}
  </li>
);
