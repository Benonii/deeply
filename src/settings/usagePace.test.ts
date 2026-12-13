import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatResetMoment, formatUsagePace, readUsagePace, readWeekProgress } from './usagePace';

import type { SpendingView } from '../types';

const MONDAY_RESET_AT = Date.UTC(2026, 11, 14);
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_START_AT = MONDAY_RESET_AT - 7 * DAY_MS;

function makeSpending(weekSpentMicros: number, isUsedUp = false): SpendingView {
  return {
    plan: 'free',
    weeklyAllowanceMicros: 1_000_000,
    weekSpentMicros,
    resetsAt: MONDAY_RESET_AT,
    decision: isUsedUp ? { kind: 'allowance_used', plan: 'free', resetsAt: MONDAY_RESET_AT } : { kind: 'allowed' },
    hasSubscription: false,
    claudeCoursesThisWeek: 0
  };
}

describe('readWeekProgress', () => {
  it('places the now marker by time through the week', () => {
    const progress = readWeekProgress(makeSpending(370_000), WEEK_START_AT + 5.5 * DAY_MS);
    assert.deepEqual(progress, { usedPercent: 37, elapsedPercent: 79, dayOfWeek: 6 });
  });

  it('caps spending past the allowance at 100 percent', () => {
    assert.equal(readWeekProgress(makeSpending(1_400_000), WEEK_START_AT).usedPercent, 100);
  });
});

describe('readUsagePace', () => {
  it('is on track when usage trails the week', () => {
    assert.equal(readUsagePace(makeSpending(300_000), WEEK_START_AT + 3.5 * DAY_MS).kind, 'onTrack');
  });

  it('is on track with no usage on the first minute of the week', () => {
    assert.equal(readUsagePace(makeSpending(0), WEEK_START_AT).kind, 'onTrack');
  });

  it('projects the run out day when usage is ahead of the week', () => {
    const pace = readUsagePace(makeSpending(500_000), WEEK_START_AT + 2 * DAY_MS);
    assert.deepEqual(pace, { kind: 'ahead', runsOutAt: WEEK_START_AT + 4 * DAY_MS });
  });

  it('reports a used up week', () => {
    assert.equal(readUsagePace(makeSpending(1_000_000, true), WEEK_START_AT + DAY_MS).kind, 'used');
  });
});

describe('formatUsagePace', () => {
  it('names the reset day when on track', () => {
    const text = formatUsagePace({ kind: 'onTrack', resetsAt: MONDAY_RESET_AT }, 'UTC');
    assert.equal(text, "On track. You should reach Monday's reset with room to spare.");
  });

  it('names the run out day when ahead', () => {
    const text = formatUsagePace({ kind: 'ahead', runsOutAt: WEEK_START_AT + 4 * DAY_MS }, 'UTC');
    assert.equal(text, "At this pace you'll reach your limit around Friday.");
  });

  it('formats the reset moment in the reader time zone', () => {
    assert.equal(formatResetMoment(MONDAY_RESET_AT, 'Africa/Addis_Ababa'), 'Monday 3:00 AM');
  });
});
