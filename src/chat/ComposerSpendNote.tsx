import { navigateTo } from '@farm.js/core/client';
import { SpendBlockNotice } from '../account/SpendBlockNotice';
import { MONTHLY_CAP_ANCHOR } from '../account/spendCopy';
import { formatDollars, formatPrice, isNearMonthlyCap, readSpendBlock } from '../lib/money';

import type { SpendingView } from '../types';

interface ComposerSpendNoteProps {
  spending: SpendingView | null | undefined;
}

const openMonthlyCap = () => navigateTo(`/account#${MONTHLY_CAP_ANCHOR}`);

export const ComposerSpendNote = ({ spending }: ComposerSpendNoteProps) => {
  if (!spending) return null;
  const block = readSpendBlock(spending.decision);
  if (block) return <SpendBlockNotice block={block} className="chat-spend-block" onRaiseCap={openMonthlyCap} />;
  if (!isNearMonthlyCap(spending)) return null;
  return (
    <p className="chat-composer-note">
      {formatDollars(spending.periodSpentMicros)} of your {formatPrice(spending.monthlyCapMicros)} cap used this month.
    </p>
  );
};
