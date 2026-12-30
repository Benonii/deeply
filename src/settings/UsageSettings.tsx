import { PLAN_NAMES } from '../lib/allowance';
import { useSpending } from '../account/billingHooks';
import { SettingsSkeleton } from './SettingsPane';
import { openSettings } from './settingsStore';
import { formatResetMoment, formatUsagePace, readUsagePace, readWeekProgress } from './usagePace';

import type { SpendingView } from '../types';

const EDGE_PERCENT = 20;

function readNowLabelSide(elapsedPercent: number): string {
  if (elapsedPercent < EDGE_PERCENT) return 'is-label-after';
  if (elapsedPercent > 100 - EDGE_PERCENT) return 'is-label-before';
  return '';
}

export const UsageSettings = () => {
  const spending = useSpending();
  if (!spending) return <SettingsSkeleton />;
  return <UsageDetails spending={spending} now={Date.now()} />;
};

interface UsageDetailsProps {
  spending: SpendingView;
  now: number;
}

const UsageDetails = ({ spending, now }: UsageDetailsProps) => {
  const progress = readWeekProgress(spending, now);
  const claudeCourses = spending.claudeCoursesThisWeek;
  return (
    <section className="settings-section">
      <h3 className="settings-heading">
        Your usage <span className="settings-heading-note">{PLAN_NAMES[spending.plan]}</span>
      </h3>
      <p className="settings-usage-status" role="status">
        {formatUsagePace(readUsagePace(spending, now))}
      </p>
      <div className="settings-meter">
        <div className="settings-row-text">
          <p className="settings-row-title">This week</p>
          <p className="settings-row-detail">Resets {formatResetMoment(spending.resetsAt)}</p>
        </div>
        <div className="settings-meter-bar" aria-hidden>
          <span className="settings-meter-fill" style={{ width: `${progress.usedPercent}%` }} />
          <span
            className={`settings-meter-now ${readNowLabelSide(progress.elapsedPercent)}`}
            style={{ left: `${progress.elapsedPercent}%` }}
          >
            <span className="settings-meter-now-label">Now: day {progress.dayOfWeek} of 7</span>
          </span>
        </div>
        <p className="settings-meter-percent" title="Used this week">
          {progress.usedPercent}%
        </p>
      </div>
      <p className="settings-note">
        Chat, quizzes, explain-backs, Simplify, voice and courses Deeply builds for you all count. At 80% the composer
        shows a quiet note. At 100% sending pauses until the reset.
      </p>
      <h3 className="settings-subheading">Free for you</h3>
      <p className="settings-row-detail">Courses your own Claude builds through the connector never count.</p>
      <div className="settings-row">
        <div className="settings-row-text">
          <p className="settings-row-title">Courses built with Claude</p>
          <p className="settings-row-detail">This week</p>
        </div>
        <p className="settings-row-value">
          {claudeCourses} {claudeCourses === 1 ? 'course' : 'courses'}
        </p>
      </div>
      <div className="settings-actions">
        <button className="acc-secondary" type="button" onClick={() => openSettings('plan')}>
          <span>See plans</span>
        </button>
      </div>
    </section>
  );
};
