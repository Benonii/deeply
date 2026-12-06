import { CodeStepBadge } from './CodeStepBadge';
import { describeStepLines } from './codeViews';
import { Inline } from './md';

import type { CodeLogicStep } from '../types';

interface CodeStepRailProps {
  steps: CodeLogicStep[];
  stepNumbers: (number | null)[];
  language: string;
  pickedStep: number | null;
  onPickStep: (step: number | null) => void;
}

export const CodeStepRail = ({ steps, stepNumbers, language, pickedStep, onPickStep }: CodeStepRailProps) => (
  <ol className="code-step-rail" aria-label="Steps">
    {steps.map((step, index) => {
      const isPicked = index === pickedStep;
      return (
        <li key={step.title} className={isPicked ? 'code-step-rail-item on' : 'code-step-rail-item'}>
          <button
            type="button"
            className={step.skippable ? 'code-step-rail-pick is-skippable' : 'code-step-rail-pick'}
            aria-pressed={isPicked}
            onClick={() => onPickStep(isPicked ? null : index)}
          >
            <CodeStepBadge number={stepNumbers[index]} isActive={isPicked} />
            <span className="code-step-rail-title">{step.title}</span>
            <span className="code-step-rail-lines">{describeStepLines(step, language)}</span>
          </button>
          {isPicked && (
            <p className="code-step-rail-text">
              <Inline text={step.text} />
            </p>
          )}
        </li>
      );
    })}
  </ol>
);
