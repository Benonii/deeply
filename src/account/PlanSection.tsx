import { formatAllowanceUsedMessage, formatMessagesLeft, formatResetDate } from '../lib/allowance';
import { PLAN_NAMES, readPercentLeft } from '../lib/allowance';
import { usePlansAvailable, useSpending } from './billingHooks';
import { PlanList } from './PlanList';
import { PlanSkeleton } from './PlanSkeleton';
import { WeeklyAllowanceBar } from './WeeklyAllowanceBar';

export const PlanSection = () => {
  const spending = useSpending();
  const plansAvailable = usePlansAvailable();
  if (!spending) return <PlanSkeleton />;
  const percentLeft = readPercentLeft(spending);
  const messagesLeft = formatMessagesLeft(spending);
  return (
    <section className="acc-spend">
      <p className="acc-label">{PLAN_NAMES[spending.plan]} plan</p>
      <p className="acc-spend-line">
        <strong>{percentLeft}%</strong> of this week's allowance left
      </p>
      <WeeklyAllowanceBar percentLeft={percentLeft} />
      <div className="acc-week-facts">
        {messagesLeft && <span>{messagesLeft}</span>}
        <span>Resets {formatResetDate(spending.resetsAt)}</span>
      </div>
      {spending.decision.kind === 'allowance_used' && (
        <div className="acc-spend-block" role="status">
          <p>{formatAllowanceUsedMessage(spending.decision.plan)}</p>
        </div>
      )}
      <p className="acc-fine">
        Chat, voice, images and courses Deeply builds count toward it. Courses your own Claude builds never do.
      </p>
      {plansAvailable && <PlanList spending={spending} />}
    </section>
  );
};
