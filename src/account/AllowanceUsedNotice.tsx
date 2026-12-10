import { Link } from '@farm.js/core/client';
import { formatAllowanceUsedMessage } from '../lib/allowance';
import { usePlansAvailable } from './billingHooks';

import type { AllowanceUsedDecision } from '../types';

interface AllowanceUsedNoticeProps {
  decision: AllowanceUsedDecision;
  className: string;
}

export const AllowanceUsedNotice = ({ decision, className }: AllowanceUsedNoticeProps) => {
  const plansAvailable = usePlansAvailable();
  return (
    <div className={className} role="status">
      <p>{formatAllowanceUsedMessage(decision.plan)}</p>
      {plansAvailable && decision.plan !== 'pro' && (
        <Link className="btn ghost" href="/account">
          Upgrade
        </Link>
      )}
    </div>
  );
};
