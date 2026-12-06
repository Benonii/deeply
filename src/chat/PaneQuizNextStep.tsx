import { ArrowRight } from 'lucide-react';

import type { PaneQuizNextModule } from '../types';

interface PaneQuizNextStepProps {
  isPerfect: boolean;
  nextModule: PaneQuizNextModule | null;
  onOpenModule: (moduleId: string) => void;
  onRetake: () => void;
  onBack: () => void;
}

export const PaneQuizNextStep = ({ isPerfect, nextModule, onOpenModule, onRetake, onBack }: PaneQuizNextStepProps) => {
  if (isPerfect && nextModule) {
    return (
      <div className="pquiz-actions">
        <button type="button" className="btn primary" onClick={() => onOpenModule(nextModule.id)}>
          <span>
            Next: Module {nextModule.number}, {nextModule.title}
          </span>
          <ArrowRight size={16} aria-hidden />
        </button>
        <button type="button" className="btn ghost" onClick={onBack}>
          Back to the module
        </button>
      </div>
    );
  }
  if (isPerfect) {
    return (
      <div className="pquiz-actions">
        <button type="button" className="btn primary" onClick={onBack}>
          Back to the module
        </button>
        <button type="button" className="btn ghost" onClick={onRetake}>
          Take it again
        </button>
      </div>
    );
  }
  return (
    <div className="pquiz-next">
      <p className="pquiz-note">Go through the right answers below, then take the quiz again.</p>
      <div className="pquiz-actions">
        <button type="button" className="btn primary" onClick={onRetake}>
          Take it again
        </button>
        <button type="button" className="btn ghost" onClick={onBack}>
          Back to the module
        </button>
      </div>
    </div>
  );
};
