import type { BlockedSpendKind, SpendDecision } from './types';

export const NEEDS_CARD_MESSAGE = 'Your free start is used up. Add a card to keep going.';

export const CAP_REACHED_MESSAGE = "You've hit your monthly cap. Raise it in your account to keep going.";

export const PAST_DUE_MESSAGE = "Your last payment didn't go through. Update your card to keep going.";

const BLOCKED_SPEND_MESSAGES: Record<BlockedSpendKind, string> = {
  needs_card: NEEDS_CARD_MESSAGE,
  cap_reached: CAP_REACHED_MESSAGE,
  past_due: PAST_DUE_MESSAGE
};

export function readSpendMessage(decision: SpendDecision): string | null {
  if (decision.kind === 'allowed') return null;
  return BLOCKED_SPEND_MESSAGES[decision.kind];
}
