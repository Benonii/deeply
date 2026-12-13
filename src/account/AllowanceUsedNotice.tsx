import { SettingsLink } from '../settings/SettingsLink';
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
      <p>{formatAllowanceUsedMessage(decision)}</p>
      {plansAvailable && decision.plan !== 'pro' && (
        <SettingsLink className="btn ghost" section="plan">
          Upgrade
        </SettingsLink>
      )}
    </div>
  );
};
