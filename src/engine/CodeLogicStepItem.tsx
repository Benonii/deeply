import { Check, CodeXml } from 'lucide-react';

import { CodeStepBadge } from './CodeStepBadge';
import { describeStepLines } from './codeViews';
import { Inline } from './md';

import type { CodeLogicStep } from '../types';

interface CodeLogicStepItemProps {
  step: CodeLogicStep;
  number: number | null;
  language: string;
  isActive: boolean;
  onShowCode: () => void;
}

export const CodeLogicStepItem = ({ step, number, language, isActive, onShowCode }: CodeLogicStepItemProps) => (
  <li className={step.skippable ? 'code-logic-step is-skippable' : 'code-logic-step'}>
    <CodeStepBadge number={number} isActive={isActive} />
    <div className="code-logic-step-body">
      <h4 className="code-logic-step-title">
        {step.title}
        {step.skippable && <span className="code-logic-skip">You can skip this</span>}
      </h4>
      <p className="code-logic-step-text">
        <Inline text={step.text} />
      </p>
      {step.prints !== undefined && (
        <div className="code-logic-fact">
          <span className="code-logic-label">Prints</span>
          <pre className="code-logic-prints">{step.prints}</pre>
        </div>
      )}
      {step.holds !== undefined && step.holds.length > 0 && (
        <div className="code-logic-fact">
          <span className="code-logic-label">Now true</span>
          <ul className="code-logic-holds">
            {step.holds.map((hold) => (
              <li key={hold.claim}>
                <Check className="code-logic-hold-icon" size={14} aria-hidden />
                <span>{hold.claim}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <button type="button" className="code-logic-show" onClick={onShowCode}>
        <CodeXml aria-hidden />
        <span>Show code · {describeStepLines(step, language)}</span>
      </button>
    </div>
  </li>
);
