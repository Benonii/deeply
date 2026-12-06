import { Minus } from 'lucide-react';

interface CodeStepBadgeProps {
  number: number | null;
  isActive?: boolean;
}

export const CodeStepBadge = ({ number, isActive = false }: CodeStepBadgeProps) => (
  <span className={isActive ? 'code-step-badge on' : 'code-step-badge'} aria-hidden>
    {number === null ? <Minus size={12} strokeWidth={2.5} /> : number}
  </span>
);
