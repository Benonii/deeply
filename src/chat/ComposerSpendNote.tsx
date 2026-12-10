import { AllowanceUsedNotice } from '../account/AllowanceUsedNotice';
import { formatAllowanceNote, isNearAllowanceEnd } from '../lib/allowance';

import type { SpendingView } from '../types';

interface ComposerSpendNoteProps {
  spending: SpendingView | null | undefined;
}

export const ComposerSpendNote = ({ spending }: ComposerSpendNoteProps) => {
  if (!spending) return null;
  if (spending.decision.kind === 'allowance_used')
    return <AllowanceUsedNotice decision={spending.decision} className="chat-spend-block" />;
  if (!isNearAllowanceEnd(spending)) return null;
  return <p className="chat-composer-note">{formatAllowanceNote(spending)}</p>;
};
