import { Check, X } from 'lucide-react';
import type { TraceStepState } from '../../types';

interface TraceStepIconProps {
  state: TraceStepState;
}

export const TraceStepIcon = ({ state }: TraceStepIconProps) => {
  if (state === 'active') return <span className="ai-step-spinner" aria-hidden="true" />;
  if (state === 'todo') return <span className="ai-step-pending" aria-hidden="true" />;
  const StepIcon = state === 'done' ? Check : X;
  return <StepIcon className="ai-step-icon" size={14} strokeWidth={2.5} aria-hidden="true" />;
};
