import { FREE_PLAN_DETAIL, formatPlanDetail, PLAN_NAMES, PLAN_OFFERS } from '../lib/allowance';
import { useBillingAction } from './billingHooks';
import { PlanRow } from './PlanRow';

import type { Plan, SpendingView } from '../types';

interface PlanListProps {
  spending: SpendingView;
}

const PLAN_CHOICES = [
  { plan: 'free' as const, detail: FREE_PLAN_DETAIL },
  ...PLAN_OFFERS.map((offer) => ({ plan: offer.plan, detail: formatPlanDetail(offer) }))
];

export const PlanList = ({ spending }: PlanListProps) => {
  const { runBillingAction, pendingAction, outcome } = useBillingAction();
  const verb = spending.plan === 'free' ? 'Upgrade to' : 'Switch to';
  const readActionLabel = (plan: Plan) => `${verb} ${PLAN_NAMES[plan]}`;
  return (
    <div className="acc-plans">
      <ul className="acc-plan-list">
        {PLAN_CHOICES.map((choice) => (
          <PlanRow
            key={choice.plan}
            name={PLAN_NAMES[choice.plan]}
            detail={choice.detail}
            isCurrent={choice.plan === spending.plan}
            isPending={pendingAction === choice.plan}
            isDisabled={pendingAction !== null}
            actionLabel={readActionLabel(choice.plan)}
            onChoose={() => void runBillingAction(choice.plan)}
          />
        ))}
      </ul>
      {spending.hasSubscription && (
        <button
          type="button"
          className="acc-secondary"
          disabled={pendingAction !== null}
          onClick={() => void runBillingAction('portal')}
        >
          {pendingAction === 'portal' ? 'Opening…' : 'Manage billing'}
        </button>
      )}
      {outcome && (
        <p className={outcome.kind === 'error' ? 'acc-error' : 'acc-fine'} role="status">
          {outcome.text}
        </p>
      )}
    </div>
  );
};
