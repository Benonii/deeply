import { CodeLogicView } from './CodeLogicView';
import { CodeWalkthrough } from './CodeWalkthrough';

import type { CodeLogic, CodeVariant } from '../../convex/lib/courseSchema';
import type { CodeStepPick, CodeView } from '../types';

interface CodeLogicViewsProps {
  logic: CodeLogic;
  view: CodeView;
  version: CodeVariant;
  code: string;
  stepPick: CodeStepPick;
  onPickStep: (step: number | null, shouldScroll?: boolean) => void;
  onShowCode: (step: number) => void;
}

export const CodeLogicViews = ({
  logic,
  view,
  version,
  code,
  stepPick,
  onPickStep,
  onShowCode
}: CodeLogicViewsProps) =>
  view === 'logic' ? (
    <CodeLogicView logic={logic} language={version.lang} activeStep={stepPick.step} onShowCode={onShowCode} />
  ) : (
    <CodeWalkthrough logic={logic} version={version} code={code} stepPick={stepPick} onPickStep={onPickStep} />
  );
