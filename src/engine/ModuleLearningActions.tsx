import { readSubjectID } from './subjects';

import type { ModulePack } from '../../convex/lib/courseSchema';
import type { LearningHost } from '../types';

interface ModuleLearningActionsProps {
  host: LearningHost;
  pack: ModulePack;
}

function findExplainBackSubject(pack: ModulePack): string | null {
  for (const section of pack.sections) {
    const index = section.blocks.findIndex((block) => block.type === 'explainback');
    const block = section.blocks[index];
    if (block) return readSubjectID(block, `${pack.id}/${section.id}/${index}`);
  }
  return null;
}

export const ModuleLearningActions = ({ host, pack }: ModuleLearningActionsProps) => {
  const explainBackSubject = findExplainBackSubject(pack);
  const hasQuiz = host.questionCount(pack.id) > 0;
  if (!hasQuiz && !explainBackSubject) return null;
  return (
    <div className="learn-end" role="group" aria-label="Check what you learned">
      {hasQuiz && (
        <button type="button" className="btn primary" onClick={() => host.openQuiz(pack.id)}>
          Take the module {pack.n} quiz
        </button>
      )}
      {explainBackSubject && (
        <button type="button" className="btn ghost" onClick={() => host.postExplainBack(explainBackSubject)}>
          Explain it back
        </button>
      )}
    </div>
  );
};
