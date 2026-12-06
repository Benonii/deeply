import { useState } from 'react';

import { CodeRunner } from './CodeRunner';
import { CodeStepHead } from './CodeStepHead';
import { CodeStepLines } from './CodeStepLines';
import { CodeStepNavigation } from './CodeStepNavigation';
import { CodeStepRail } from './CodeStepRail';
import { numberSteps } from './codeViews';

import type { CodeLogic, CodeVariant } from '../../convex/lib/courseSchema';
import type { CodeStepPick } from '../types';

interface CodeWalkthroughProps {
  logic: CodeLogic;
  version: CodeVariant;
  code: string;
  stepPick: CodeStepPick;
  onPickStep: (step: number | null, shouldScroll?: boolean) => void;
}

export const CodeWalkthrough = ({ logic, version, code, stepPick, onPickStep }: CodeWalkthroughProps) => {
  const [expandedSteps, setExpandedSteps] = useState<ReadonlySet<number>>(new Set());
  const stepNumbers = numberSteps(logic.steps);
  const renderLines = (draft: string) => (
    <CodeStepLines
      code={draft}
      lang={version.lang}
      steps={logic.steps}
      stepPick={stepPick}
      expandedSteps={expandedSteps}
      onPickStep={(step) => onPickStep(step, false)}
      onExpand={(step) => setExpandedSteps(new Set([...expandedSteps, step]))}
    />
  );
  const footNavigation = (
    <CodeStepNavigation
      steps={logic.steps}
      stepNumbers={stepNumbers}
      pickedStep={stepPick.step}
      className="is-foot"
      onPickStep={onPickStep}
    />
  );
  return (
    <div className="code-walk">
      <CodeStepRail
        steps={logic.steps}
        stepNumbers={stepNumbers}
        language={version.lang}
        pickedStep={stepPick.step}
        onPickStep={onPickStep}
      />
      <div className="code-walk-main">
        <CodeStepHead
          steps={logic.steps}
          stepNumbers={stepNumbers}
          pickedStep={stepPick.step}
          onPickStep={onPickStep}
        />
        {version.runnable ? (
          <CodeRunner
            key={code}
            language={version.runnable}
            lang={version.lang}
            code={code}
            expectedOutput={version.expectedOutput}
            renderView={stepPick.step === null ? undefined : renderLines}
            controls={footNavigation}
          />
        ) : (
          <>
            {renderLines(code)}
            <div className="runner-bar">{footNavigation}</div>
          </>
        )}
      </div>
    </div>
  );
};
