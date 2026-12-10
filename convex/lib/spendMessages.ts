import { PLAN_NAMES } from './billingPolicy';

import type { SpendDecision } from './types';

export function readSpendMessage(decision: SpendDecision): string | null {
  if (decision.kind === 'allowed') return null;
  const allowanceName = decision.plan === 'free' ? 'free' : PLAN_NAMES[decision.plan];
  return `You've used this week's ${allowanceName} allowance. It resets Monday.`;
}
