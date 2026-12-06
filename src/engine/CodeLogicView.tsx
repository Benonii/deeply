import { CodeLogicStepItem } from './CodeLogicStepItem';
import { numberSteps } from './codeViews';
import { Inline } from './md';

import type { CodeLogic } from '../../convex/lib/courseSchema';

interface CodeLogicViewProps {
  logic: CodeLogic;
  language: string;
  activeStep: number | null;
  onShowCode: (step: number) => void;
}

export const CodeLogicView = ({ logic, language, activeStep, onShowCode }: CodeLogicViewProps) => {
  const stepNumbers = numberSteps(logic.steps);
  return (
    <div className="code-logic">
      <div className="code-logic-intro">
        <p className="code-logic-goal">
          <span className="code-logic-label">Goal</span>
          <span>
            <Inline text={logic.goal} />
          </span>
        </p>
        {logic.names.length > 0 && (
          <div className="code-logic-names">
            <span className="code-logic-label">Names in this code</span>
            <ul>
              {logic.names.map((name) => (
                <li key={name.identifier}>
                  <span>{name.plain}</span>
                  <code className="code-logic-identifier">{name.identifier}</code>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <ol className="code-logic-steps">
        {logic.steps.map((step, index) => (
          <CodeLogicStepItem
            key={step.title}
            step={step}
            number={stepNumbers[index]}
            language={language}
            isActive={activeStep === index}
            onShowCode={() => onShowCode(index)}
          />
        ))}
      </ol>
    </div>
  );
};
