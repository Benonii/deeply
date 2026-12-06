import { CodeXml } from 'lucide-react';

import { CodeStepNavigation } from './CodeStepNavigation';
import { Inline } from './md';

import type { CodeLogicStep } from '../types';

interface CodeSequenceStepFootProps {
  steps: CodeLogicStep[];
  stepNumbers: (number | null)[];
  shownStep: number;
  listedSteps: number[];
  onPickStep: (step: number | null) => void;
  onShowCode: (step: number) => void;
}

export const CodeSequenceStepFoot = ({
  steps,
  stepNumbers,
  shownStep,
  listedSteps,
  onPickStep,
  onShowCode
}: CodeSequenceStepFootProps) => {
  const step = steps[shownStep];
  const number = stepNumbers[shownStep];
  return (
    <div className="sequence-foot">
      <div className="sequence-foot-text" key={shownStep}>
        <p className="sequence-foot-title">
          {number !== null && `${number} · `}
          {step?.title}
        </p>
        {step !== undefined && (
          <p className="sequence-foot-body">
            <Inline text={step.text} />
          </p>
        )}
      </div>
      <div className="sequence-foot-bar">
        <CodeStepNavigation
          steps={steps}
          stepNumbers={stepNumbers}
          pickedStep={shownStep}
          listedSteps={listedSteps}
          className="is-diagram"
          onPickStep={onPickStep}
        />
        <button type="button" className="code-logic-show" onClick={() => onShowCode(shownStep)}>
          <CodeXml aria-hidden />
          <span>Code for this step</span>
        </button>
      </div>
    </div>
  );
};
