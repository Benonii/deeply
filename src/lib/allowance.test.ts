import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatAllowanceNote, formatAllowanceUsedMessage, formatResetWeekday } from './allowance';
import { isNearAllowanceEnd, readPercentLeft } from './allowance';

import type { SpendingView } from '../types';

const MONDAY_RESET_AT = Date.UTC(2026, 11, 14);

function makeFreeSpending(weekSpentMicros: number): SpendingView {
  return {
    plan: 'free',
    weeklyAllowanceMicros: 750_000,
    weekSpentMicros,
    resetsAt: MONDAY_RESET_AT,
    decision: { kind: 'allowed' },
    hasSubscription: false,
    claudeCoursesThisWeek: 0
  };
}

describe('readPercentLeft', () => {
  it('reads the share of the weekly allowance still left, rounded down', () => {
    assert.equal(readPercentLeft(makeFreeSpending(285_000)), 62);
    assert.equal(readPercentLeft(makeFreeSpending(1)), 99);
    assert.equal(readPercentLeft(makeFreeSpending(0)), 100);
    assert.equal(readPercentLeft(makeFreeSpending(600_000)), 20);
  });

  it('never goes below zero when a turn ran past the allowance', () => {
    assert.equal(readPercentLeft(makeFreeSpending(900_000)), 0);
  });

  it('reads zero when there is no allowance at all', () => {
    assert.equal(readPercentLeft({ weeklyAllowanceMicros: 0, weekSpentMicros: 0 }), 0);
  });
});

describe('isNearAllowanceEnd', () => {
  it('starts the quiet note at 80% used', () => {
    assert.equal(isNearAllowanceEnd(makeFreeSpending(599_999)), false);
    assert.equal(isNearAllowanceEnd(makeFreeSpending(600_000)), true);
  });

  it('leaves a used-up week to the blocked notice', () => {
    const usedUp = makeFreeSpending(750_000);
    usedUp.decision = { kind: 'allowance_used', plan: 'free', resetsAt: MONDAY_RESET_AT };
    assert.equal(isNearAllowanceEnd(usedUp), false);
  });
});

describe('reset day', () => {
  it('names the weekday of the reset in the reader time zone', () => {
    assert.equal(formatResetWeekday(MONDAY_RESET_AT, 'UTC'), 'Monday');
    assert.equal(formatResetWeekday(MONDAY_RESET_AT, 'America/New_York'), 'Sunday');
  });

  it('writes the quiet note with the share left and the reset weekday', () => {
    const note = formatAllowanceNote(makeFreeSpending(600_000), 'UTC');
    assert.equal(note, "20% of this week's allowance left. Resets Monday.");
  });
});

describe('plan copy', () => {
  it('names the plan and the local reset weekday for a used-up week', () => {
    const mondayUTC = Date.UTC(2026, 11, 14);
    const free = { kind: 'allowance_used' as const, plan: 'free' as const, resetsAt: mondayUTC };
    const plus = { ...free, plan: 'plus' as const };
    const pro = { ...free, plan: 'pro' as const };
    assert.equal(formatAllowanceUsedMessage(free, 'UTC'), "You've used this week's free allowance. It resets Monday.");
    assert.equal(formatAllowanceUsedMessage(plus, 'UTC'), "You've used this week's Plus allowance. It resets Monday.");
    assert.equal(
      formatAllowanceUsedMessage(pro, 'America/New_York'),
      "You've used this week's Pro allowance. It resets Sunday."
    );
  });
});
