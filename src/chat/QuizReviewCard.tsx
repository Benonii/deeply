import { usePaneControl } from './paneControl';
import { QuizReviewItemRow } from './QuizReviewItemRow';
import { GlassLayer } from '../engine/GlassLayer';
import { Inline } from '../engine/md';

import type { ToolCallMessagePartProps } from '@assistant-ui/react';
import type { QuizReview } from '../../convex/lib/types';

export const QuizReviewCard = ({ result }: ToolCallMessagePartProps<unknown, QuizReview>) => {
  const { openSection } = usePaneControl();
  if (!result) return null;
  const openReread = (sectionId: string) =>
    openSection({ moduleNumber: result.moduleNumber, moduleId: result.moduleId, sectionId });
  return (
    <article className="lcard glass-surface" aria-label={`Quiz review, module ${result.moduleNumber}`}>
      <GlassLayer />
      <span className="lcard-kicker">
        Quiz done · Module {result.moduleNumber} · {result.correct} of {result.total}
      </span>
      <p className="lcard-lede">
        <Inline text={result.summary} />
      </p>
      <ol className="lcard-items">
        {result.items.map((reviewItem, index) => (
          <QuizReviewItemRow
            key={reviewItem.questionId}
            reviewItem={reviewItem}
            number={index + 1}
            onReread={openReread}
          />
        ))}
      </ol>
      {result.reread.length > 0 && (
        <p className="lcard-reread">
          Reread{' '}
          {result.reread.map((section, index) => (
            <span key={section.sectionId}>
              {index > 0 && ' and '}
              <button type="button" className="lcard-link" onClick={() => openReread(section.sectionId)}>
                “{section.sectionTitle}”
              </button>
            </span>
          ))}{' '}
          in module {result.moduleNumber}, then try the quiz again.
        </p>
      )}
    </article>
  );
};
