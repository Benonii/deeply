import type { SpendBlock, SpendBlockCopy } from '../types';

export const SPEND_BLOCK_COPY: Record<SpendBlock['kind'], SpendBlockCopy> = {
  needs_card: { message: 'Your free start is used up. Add a card to keep going.', actionLabel: 'Add a card' },
  cap_reached: { message: "You've hit your monthly cap.", actionLabel: 'Raise cap' },
  past_due: { message: "Your last payment didn't go through.", actionLabel: 'Update card' }
};

export const MONTHLY_CAP_ANCHOR = 'monthly-cap';
