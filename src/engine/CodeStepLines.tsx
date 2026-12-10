import { ChevronsUpDown } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';

import { listCodeLineRows, mapLinesToSteps } from './codeViews';
import { highlightLines } from './highlight';

import type { CodeLineRow, CodeLogicStep, CodeStepPick } from '../types';

interface CodeStepLinesProps {
  code: string;
  lang: string;
  steps: CodeLogicStep[];
  stepPick: CodeStepPick;
  expandedSteps: ReadonlySet<number>;
  onPickStep: (step: number) => void;
  onExpand: (step: number) => void;
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const listFoldedSteps = (steps: CodeLogicStep[], pickedStep: number | null, expandedSteps: ReadonlySet<number>) =>
  new Set(
    steps.flatMap((step, index) =>
      step.skippable && pickedStep !== null && index !== pickedStep && !expandedSteps.has(index) ? [index] : []
    )
  );

const readLineState = (row: Extract<CodeLineRow, { kind: 'line' }>, pickedStep: number | null): string => {
  if (pickedStep === null) return 'code-step-line';
  return row.step === pickedStep ? 'code-step-line is-on' : 'code-step-line is-off';
};

const centerLineInContainer = (container: HTMLElement, line: Element): number => {
  const lineBox = line.getBoundingClientRect();
  const offsetInContent = lineBox.top - container.getBoundingClientRect().top + container.scrollTop;
  return offsetInContent - (container.clientHeight - lineBox.height) / 2;
};

const readClickedStep = (event: MouseEvent): number | null => {
  if (!(event.target instanceof Element) || window.getSelection()?.isCollapsed === false) return null;
  const step = event.target.closest<HTMLElement>('[data-step]')?.dataset.step;
  return step === undefined ? null : Number(step);
};

export const CodeStepLines = ({
  code,
  lang,
  steps,
  stepPick,
  expandedSteps,
  onPickStep,
  onExpand
}: CodeStepLinesProps) => {
  const containerReference = useRef<HTMLPreElement>(null);
  const pickStepReference = useRef(onPickStep);
  pickStepReference.current = onPickStep;
  const lines = useMemo(() => highlightLines(code, lang), [code, lang]);
  const lineSteps = useMemo(() => mapLinesToSteps(steps, lang, lines.length), [steps, lang, lines.length]);
  const rows = listCodeLineRows(lineSteps, listFoldedSteps(steps, stepPick.step, expandedSteps));

  useEffect(() => {
    const container = containerReference.current;
    if (!container) return;
    const pickClickedStep = (event: MouseEvent) => {
      const step = readClickedStep(event);
      if (step !== null) pickStepReference.current(step);
    };
    container.addEventListener('click', pickClickedStep);
    return () => container.removeEventListener('click', pickClickedStep);
  }, []);

  useEffect(() => {
    if (stepPick.step === null || !stepPick.shouldScroll) return;
    const container = containerReference.current;
    const firstLine = container?.querySelector(`[data-step="${stepPick.step}"]`);
    if (!container || !firstLine) return;
    const behavior = window.matchMedia(REDUCED_MOTION_QUERY).matches ? 'instant' : 'smooth';
    container.scrollTo({ top: centerLineInContainer(container, firstLine), behavior });
  }, [stepPick]);

  return (
    <pre className="code-step-lines" ref={containerReference}>
      <code className="code-step-lines-body">
        {rows.map((row) =>
          row.kind === 'fold' ? (
            <button
              key={`fold-${row.first}`}
              type="button"
              className="code-step-fold"
              onClick={() => onExpand(row.step)}
            >
              <span className="code-line-number">{row.first}</span>
              <span className="code-step-fold-label">
                <ChevronsUpDown className="code-step-fold-icon" aria-hidden />
                <span>
                  {steps[row.step].title} · {row.last - row.first + 1} lines
                </span>
              </span>
            </button>
          ) : (
            <span key={row.number} className={readLineState(row, stepPick.step)} data-step={row.step ?? undefined}>
              <span className="code-line-number">{row.number}</span>
              <span className="code-line-text">{lines[row.number - 1]}</span>
            </span>
          )
        )}
      </code>
    </pre>
  );
};
