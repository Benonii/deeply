import { ChevronLeft, ChevronRight } from 'lucide-react';

import { describeStepPosition, findNextStep, findPreviousStep } from './codeViews';

import type { CodeLogicStep } from '../types';

interface CodeStepNavigationProps {
  steps: CodeLogicStep[];
  stepNumbers: (number | null)[];
  pickedStep: number | null;
  className: string;
  onPickStep: (step: number | null) => void;
}

export const CodeStepNavigation = ({
  steps,
  stepNumbers,
  pickedStep,
  className,
  onPickStep
}: CodeStepNavigationProps) => {
  const previousStep = findPreviousStep(pickedStep);
  const nextStep = findNextStep(steps, pickedStep);
  return (
    <nav className={`code-step-navigation ${className}`} aria-label="Code steps">
      <button
        type="button"
        className="copy-btn is-icon"
        aria-label="Previous step"
        disabled={previousStep === null}
        onClick={() => onPickStep(previousStep)}
      >
        <ChevronLeft aria-hidden />
      </button>
      <span className="code-step-position" aria-live="polite">
        {describeStepPosition(stepNumbers, pickedStep)}
      </span>
      <button
        type="button"
        className="copy-btn is-icon"
        aria-label="Next step"
        disabled={nextStep === null}
        onClick={() => onPickStep(nextStep)}
      >
        <ChevronRight aria-hidden />
      </button>
    </nav>
  );
};
