import { formatDollars, formatDollarsLeft, formatPrice, hasCardOnFile, readSpendBlock } from '../lib/money';
import { useOpenBilling, useSpending } from './billingHooks';
import { MonthlyCapControl } from './MonthlyCapControl';
import { PriceList } from './PriceList';
import { SpendBlockNotice } from './SpendBlockNotice';
import { SpendingSkeleton } from './SpendingSkeleton';
import { MONTHLY_CAP_ANCHOR } from './spendCopy';

const focusCapInput = () => document.getElementById(`${MONTHLY_CAP_ANCHOR}-input`)?.focus();

export const SpendingSection = () => {
  const spending = useSpending();
  const { openBilling, openingDestination, error } = useOpenBilling();
  if (!spending) return <SpendingSkeleton />;
  const block = readSpendBlock(spending.decision);
  const hasCard = hasCardOnFile(spending);
  const isFreeStartShown = spending.freeStartLeftMicros > 0 || !hasCard;
  return (
    <section className="acc-spend">
      {isFreeStartShown && (
        <p className="acc-spend-line">
          Free start: <strong>{formatDollarsLeft(spending.freeStartLeftMicros)}</strong> left
        </p>
      )}
      {spending.decision.kind === 'allowed' && !hasCard && (
        <p className="acc-fine">No card needed until it runs out.</p>
      )}
      {hasCard && (
        <p className="acc-spend-line">
          This month: <strong>{formatDollars(spending.periodSpentMicros)}</strong> of your{' '}
          {formatPrice(spending.monthlyCapMicros)} cap
        </p>
      )}
      {block && <SpendBlockNotice block={block} className="acc-spend-block" onRaiseCap={focusCapInput} />}
      {hasCard && <MonthlyCapControl monthlyCapMicros={spending.monthlyCapMicros} />}
      {hasCard && block?.kind !== 'past_due' && (
        <button
          type="button"
          className="acc-secondary"
          disabled={openingDestination !== null}
          onClick={() => void openBilling('portal')}
        >
          {openingDestination === 'portal' ? 'Opening…' : 'Manage card and bills'}
        </button>
      )}
      {error && <p className="acc-error">{error}</p>}
      <PriceList />
    </section>
  );
};
