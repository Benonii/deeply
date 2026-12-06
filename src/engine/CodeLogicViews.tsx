import { CodeLogicView } from './CodeLogicView';
import { CodeSequenceDiagram } from './CodeSequenceDiagram';
import { CodeWalkthrough } from './CodeWalkthrough';

import type { CodeLogic, CodeVariant } from '../../convex/lib/courseSchema';
import type { CodeStepPick, CodeView, SampleCodeTab } from '../types';

interface CodeLogicViewsProps {
  logic: CodeLogic;
  view: CodeView;
  version: CodeVariant;
  code: string;
  stepPick: CodeStepPick;
  onPickStep: (step: number | null, shouldScroll?: boolean) => void;
  onShowCode: (step: number) => void;
  onOpenCode: (context: string, tabs: SampleCodeTab[]) => void;
}

export const CodeLogicViews = ({
  logic,
  view,
  version,
  code,
  stepPick,
  onPickStep,
  onShowCode,
  onOpenCode
}: CodeLogicViewsProps) => {
  if (view === 'logic')
    return <CodeLogicView logic={logic} language={version.lang} activeStep={stepPick.step} onShowCode={onShowCode} />;
  if (view === 'diagram' && logic.diagram !== undefined)
    return (
      <CodeSequenceDiagram
        source={{ logic, diagram: logic.diagram, language: version.lang, code }}
        pickedStep={stepPick.step}
        onPickStep={onPickStep}
        onShowCode={onShowCode}
        onOpenCode={onOpenCode}
      />
    );
  return <CodeWalkthrough logic={logic} version={version} code={code} stepPick={stepPick} onPickStep={onPickStep} />;
};
