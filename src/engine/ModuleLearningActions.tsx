import { readSubjectID } from './subjects';

import type { ModulePack } from '../../convex/lib/courseSchema';
import type React from 'react';
import type { LearningHost } from '../types';

interface ModuleLearningActionsProps {
  host: LearningHost;
  pack: ModulePack;
  completeAction?: React.ReactNode;
}

function findExplainBackSubject(pack: ModulePack): string | null {
  for (const section of pack.sections) {
    const index = section.blocks.findIndex((block) => block.type === 'explainback');
    const block = section.blocks[index];
    if (block) return readSubjectID(block, `${pack.id}/${section.id}/${index}`);
  }
  return null;
}

export const ModuleLearningActions = ({ host, pack, completeAction }: ModuleLearningActionsProps) => {
  const explainBackSubject = findExplainBackSubject(pack);
  const { quiz, postExplainBack } = host;
  const hasQuiz = quiz !== null && quiz.questionCount(pack.id) > 0;
  const quizResult = hasQuiz ? quiz?.readResult(pack.id) : null;
  const shownSubject = postExplainBack ? explainBackSubject : null;
  if (!hasQuiz && !shownSubject && !completeAction) return null;
  return (
    <div className="learn-end" role="group" aria-label="Check what you learned">
      {quizResult && (
        <p className="learn-end-result">
          Your last module {pack.n} quiz: {quizResult.correct} of {quizResult.total} right
        </p>
      )}
      {hasQuiz && (
        <button type="button" className="btn primary" onClick={() => quiz?.openQuiz(pack.id)}>
          Take quiz
        </button>
      )}
      {shownSubject && postExplainBack && (
        <button type="button" className="btn ghost learn-end-explain" onClick={() => postExplainBack(shownSubject)}>
          Explain it back
        </button>
      )}
      {completeAction}
    </div>
  );
};
