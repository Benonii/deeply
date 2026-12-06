import { CodeStepNavigation } from './CodeStepNavigation';
import { describeStepPosition } from './codeViews';
import { Inline } from './md';

import type { CodeLogicStep } from '../types';

interface CodeStepHeadProps {
  steps: CodeLogicStep[];
  stepNumbers: (number | null)[];
  pickedStep: number | null;
  onPickStep: (step: number | null) => void;
}

export const CodeStepHead = ({ steps, stepNumbers, pickedStep, onPickStep }: CodeStepHeadProps) => {
  const step = pickedStep === null ? undefined : steps[pickedStep];
  return (
    <div className="code-step-head">
      <div className="code-step-head-text">
        <p className="code-step-head-title">
          <span className="code-step-head-position">
            {describeStepPosition(stepNumbers, pickedStep)}
            {step !== undefined && ' · '}
          </span>
          {step?.title}
        </p>
        <p className="code-step-head-body">
          {step === undefined ? 'Pick a step to light up its lines.' : <Inline text={step.text} />}
        </p>
      </div>
      <CodeStepNavigation
        steps={steps}
        stepNumbers={stepNumbers}
        pickedStep={pickedStep}
        className="is-head"
        onPickStep={onPickStep}
      />
    </div>
  );
};
