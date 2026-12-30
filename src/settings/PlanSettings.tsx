import { ArrowUpRight } from 'lucide-react';

import { formatMonthlyPrice, PLAN_NAMES, PLAN_OFFERS } from '../lib/allowance';
import { useBillingAction, usePlansAvailable, useSpending } from '../account/billingHooks';
import { SettingsSkeleton } from './SettingsPane';

import type { Plan, SpendingView } from '../types';

interface PlanCard {
  plan: Plan;
  price: string;
  detail: string;
  rank: number;
}

const PLAN_CARDS: PlanCard[] = [
  { plan: 'free', price: '$0', detail: 'The base weekly limit', rank: 0 },
  ...PLAN_OFFERS.map((offer, offerIndex) => ({
    plan: offer.plan,
    price: formatMonthlyPrice(offer.monthlyPriceCents),
    detail: `${offer.allowanceMultiple}x the weekly limit`,
    rank: offerIndex + 1
  }))
];

function readCardRank(plan: Plan): number {
  return PLAN_CARDS.find((card) => card.plan === plan)?.rank ?? 0;
}

export const PlanSettings = () => {
  const spending = useSpending();
  const plansAvailable = usePlansAvailable();
  if (!spending) return <SettingsSkeleton />;
  return <PlanDetails spending={spending} plansAvailable={plansAvailable} />;
};

interface PlanDetailsProps {
  spending: SpendingView;
  plansAvailable: boolean;
}

const PlanDetails = ({ spending, plansAvailable }: PlanDetailsProps) => {
  const { runBillingAction, pendingAction, outcome } = useBillingAction();
  const currentRank = readCardRank(spending.plan);
  const readActionLabel = (card: PlanCard) => {
    if (pendingAction === card.plan) return 'Opening…';
    if (card.plan === 'free') return 'Cancel plan';
    return card.rank > currentRank ? 'Upgrade' : 'Switch';
  };
  return (
    <section className="settings-section">
      <h3 className="settings-heading">Plan and billing</h3>
      <p className="settings-row-detail">Monthly plans. Each one sets your weekly limit.</p>
      <ul className="settings-plans">
        {PLAN_CARDS.map((card) => {
          const isCurrent = card.plan === spending.plan;
          const isNextUp = card.rank === currentRank + 1;
          return (
            <li key={card.plan} className={`settings-plan ${isCurrent ? 'is-current' : ''}`}>
              <p className="settings-plan-name">{PLAN_NAMES[card.plan]}</p>
              <p className="settings-plan-price">{card.price}</p>
              <p className="settings-row-detail">{card.detail}</p>
              {isCurrent ? (
                <p className="settings-plan-current">Current plan</p>
              ) : (
                plansAvailable && (
                  <button
                    className={isNextUp ? 'acc-primary' : 'acc-secondary'}
                    type="button"
                    disabled={pendingAction !== null}
                    onClick={() => void runBillingAction(card.plan)}
                  >
                    <span>{readActionLabel(card)}</span>
                  </button>
                )
              )}
            </li>
          );
        })}
      </ul>
      {!plansAvailable && <p className="settings-note">Paid plans aren't on sale yet.</p>}
      {outcome && (
        <p className={outcome.kind === 'error' ? 'settings-problem' : 'settings-note'} role="status">
          {outcome.text}
        </p>
      )}
      {spending.hasSubscription && (
        <>
          <h3 className="settings-subheading">Billing</h3>
          <div className="settings-row">
            <div className="settings-row-text">
              <p className="settings-row-title">Payment method and invoices</p>
              <p className="settings-row-detail">Handled by Polar.</p>
            </div>
            <button
              className="acc-secondary"
              type="button"
              disabled={pendingAction !== null}
              onClick={() => void runBillingAction('portal')}
            >
              <span>{pendingAction === 'portal' ? 'Opening…' : 'Manage'}</span>
              <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden />
            </button>
          </div>
        </>
      )}
    </section>
  );
};
