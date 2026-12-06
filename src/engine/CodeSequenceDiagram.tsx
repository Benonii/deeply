import { Fragment } from 'react';

import { readSequenceStyle } from '../../convex/lib/sequenceGeometry';
import { listMessageCodeTabs, listPartyCodeTabs } from './codeDrawerTabs';
import { CodeSequenceMessage } from './CodeSequenceMessage';
import { CodeSequenceParty } from './CodeSequenceParty';
import { CodeSequenceStepFoot } from './CodeSequenceStepFoot';
import { findShownDiagramStep, listDiagramSteps } from './codeSequence';
import { CodeStepBadge } from './CodeStepBadge';
import { numberSteps } from './codeViews';

import type { CSSProperties } from 'react';
import type { CodeDiagram } from '../../convex/lib/types';
import type { CodeDiagramSource, SampleCodeTab } from '../types';

interface CodeSequenceDiagramProps {
  source: CodeDiagramSource;
  pickedStep: number | null;
  onPickStep: (step: number | null, shouldScroll?: boolean) => void;
  onShowCode: (step: number) => void;
  onOpenCode: (context: string, tabs: SampleCodeTab[]) => void;
}

const describeMessageContext = (diagram: CodeDiagram, from: string, to: string) => {
  const readLabel = (partyID: string) => diagram.parties.find((party) => party.id === partyID)?.label ?? partyID;
  return `${readLabel(from)} to ${readLabel(to)}`;
};

export const CodeSequenceDiagram = ({
  source,
  pickedStep,
  onPickStep,
  onShowCode,
  onOpenCode
}: CodeSequenceDiagramProps) => {
  const { logic, diagram } = source;
  const diagramSteps = listDiagramSteps(logic, diagram);
  const shownStep = findShownDiagramStep(diagramSteps, pickedStep);
  const stepNumbers = numberSteps(logic.steps);
  const pickStep = (step: number | null) => onPickStep(step, false);
  return (
    <div className="sequence" style={readSequenceStyle(diagram.parties.length) as CSSProperties}>
      <div className="sequence-lanes">
        <div className="sequence-lifelines" aria-hidden>
          {diagram.parties.map((party) => (
            <span key={party.id} className="sequence-lifeline" />
          ))}
        </div>
        <div className="sequence-row sequence-parties">
          {diagram.parties.map((party) => (
            <CodeSequenceParty
              key={party.id}
              party={party}
              onOpenCode={() => onOpenCode(party.label, listPartyCodeTabs(source, party))}
            />
          ))}
        </div>
        {diagramSteps.map(({ step, messages }) => (
          <Fragment key={step}>
            <div className={step === shownStep ? 'sequence-step is-active' : 'sequence-step'}>
              <button type="button" className="sequence-step-pick" onClick={() => pickStep(step)}>
                <CodeStepBadge number={stepNumbers[step]} />
                <span>{logic.steps[step]?.title}</span>
              </button>
            </div>
            {messages.map((message) => (
              <CodeSequenceMessage
                key={message.id}
                diagram={diagram}
                message={message}
                isActive={step === shownStep}
                onOpenCode={() =>
                  onOpenCode(
                    describeMessageContext(diagram, message.from, message.to),
                    listMessageCodeTabs(source, message)
                  )
                }
              />
            ))}
          </Fragment>
        ))}
      </div>
      <CodeSequenceStepFoot
        steps={logic.steps}
        stepNumbers={stepNumbers}
        shownStep={shownStep}
        listedSteps={diagramSteps.map((diagramStep) => diagramStep.step)}
        onPickStep={pickStep}
        onShowCode={onShowCode}
      />
    </div>
  );
};
