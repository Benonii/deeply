import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatAllowanceNote, formatAllowanceUsedMessage, formatMessagesLeft } from './allowance';
import { formatPlanDetail, formatResetDate, formatResetWeekday } from './allowance';
import { isNearAllowanceEnd, PLAN_OFFERS, readMessagesLeft, readPercentLeft } from './allowance';

import type { SpendingView } from '../types';

const MONDAY_RESET_AT = Date.UTC(2026, 11, 14);

function makeFreeSpending(weekSpentMicros: number): SpendingView {
  return {
    plan: 'free',
    weeklyAllowanceMicros: 750_000,
    weekSpentMicros,
    resetsAt: MONDAY_RESET_AT,
    decision: { kind: 'allowed' },
    hasSubscription: false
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

describe('message estimate', () => {
  it('counts whole average messages left in the week', () => {
    assert.equal(readMessagesLeft(makeFreeSpending(0)), 833);
    assert.equal(formatMessagesLeft(makeFreeSpending(285_000)), 'About 516 messages left');
    assert.equal(
      formatMessagesLeft({ weeklyAllowanceMicros: 9_000_000, weekSpentMicros: 0 }),
      'About 10,000 messages left'
    );
  });

  it('says one message, then nothing once less than one message is left', () => {
    assert.equal(formatMessagesLeft(makeFreeSpending(750_000 - 900)), 'About 1 message left');
    assert.equal(formatMessagesLeft(makeFreeSpending(750_000 - 899)), null);
    assert.equal(formatMessagesLeft(makeFreeSpending(750_000)), null);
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
  it('names the weekday and date of the reset in the reader time zone', () => {
    assert.equal(formatResetWeekday(MONDAY_RESET_AT, 'UTC'), 'Monday');
    assert.equal(formatResetDate(MONDAY_RESET_AT, 'Europe/Berlin'), 'Monday, Dec 14');
    assert.equal(formatResetDate(MONDAY_RESET_AT, 'America/New_York'), 'Sunday, Dec 13');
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

  it('describes each paid plan by monthly price and allowance size', () => {
    assert.deepEqual(PLAN_OFFERS.map(formatPlanDetail), [
      '$8/month · 4x the free allowance',
      '$20/month · 12x the free allowance'
    ]);
  });
});
