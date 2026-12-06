import { useOpenBilling } from './billingHooks';
import { SPEND_BLOCK_COPY } from './spendCopy';

import type { SpendBlock } from '../types';

interface SpendBlockNoticeProps {
  block: SpendBlock;
  className: string;
  onRaiseCap: () => void;
}

export const SpendBlockNotice = ({ block, className, onRaiseCap }: SpendBlockNoticeProps) => {
  const { openBilling, openingDestination, error } = useOpenBilling();
  const copy = SPEND_BLOCK_COPY[block.kind];
  const runAction = () => {
    if (block.kind === 'cap_reached') return onRaiseCap();
    void openBilling(block.kind === 'needs_card' ? 'checkout' : 'portal');
  };
  return (
    <div className={className} role="status">
      <p>{error ?? copy.message}</p>
      <button type="button" className="btn primary" disabled={openingDestination !== null} onClick={runAction}>
        {openingDestination ? 'Opening…' : copy.actionLabel}
      </button>
    </div>
  );
};
