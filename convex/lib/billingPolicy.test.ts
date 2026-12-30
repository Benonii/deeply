import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { addWeekSpend, readNextResetAt, readPlan, readSpendDecision } from './billingPolicy';
import { readWeekSpentMicros, readWeekStartAt, WEEKLY_ALLOWANCE_MICROS } from './billingPolicy';
import { priceUsage } from './usagePrice';

import type { SpendWallet } from './types';

const mondayStart = Date.UTC(2026, 11, 7);
const nextMondayStart = Date.UTC(2026, 11, 14);
const lastSecondOfSunday = Date.UTC(2026, 11, 13, 23, 59, 59);
const thursdayAfternoon = Date.UTC(2026, 11, 10, 15, 30);
const warmTurn = priceUsage('gpt-6-luna', {
  inputTokens: 10348,
  inputTokenDetails: { cacheReadTokens: 10345 },
  outputTokens: 141
});

function buildWallet(fields: Partial<SpendWallet>): SpendWallet {
  return { weekStartAt: mondayStart, ...fields };
}

describe('readWeekStartAt', () => {
  it('starts the week at Monday 00:00 UTC', () => {
    assert.equal(readWeekStartAt(thursdayAfternoon), mondayStart);
    assert.equal(readWeekStartAt(mondayStart), mondayStart);
  });

  it('keeps the last second of Sunday in the old week and moves Monday 00:00 to the new one', () => {
    assert.equal(readWeekStartAt(lastSecondOfSunday), mondayStart);
    assert.equal(readWeekStartAt(nextMondayStart), nextMondayStart);
    assert.equal(readNextResetAt(lastSecondOfSunday), nextMondayStart);
    assert.equal(readNextResetAt(nextMondayStart), Date.UTC(2026, 11, 21));
  });
});

describe('readSpendDecision', () => {
  it('lets a user with no wallet spend on the free plan', () => {
    assert.equal(readPlan(null), 'free');
    assert.deepEqual(readSpendDecision(null, thursdayAfternoon), { kind: 'allowed' });
  });

  it('allows one micro under the limit and stops at exactly the limit', () => {
    const underLimit = buildWallet({ weekSpentMicros: 749_999 });
    assert.deepEqual(readSpendDecision(underLimit, thursdayAfternoon), { kind: 'allowed' });
    const atLimit = buildWallet({ weekSpentMicros: 750_000 });
    assert.deepEqual(readSpendDecision(atLimit, thursdayAfternoon), {
      kind: 'allowance_used',
      plan: 'free',
      resetsAt: nextMondayStart
    });
  });

  it('opens again at Monday 00:00 but not one second earlier', () => {
    const usedUp = buildWallet({ weekSpentMicros: WEEKLY_ALLOWANCE_MICROS.free });
    assert.equal(readSpendDecision(usedUp, lastSecondOfSunday).kind, 'allowance_used');
    assert.deepEqual(readSpendDecision(usedUp, nextMondayStart), { kind: 'allowed' });
    assert.equal(readWeekSpentMicros(usedUp, nextMondayStart), 0);
  });

  it('keeps the spent amount when the plan changes mid-week', () => {
    const freeUsedUp = buildWallet({ weekSpentMicros: 900_000 });
    assert.equal(readSpendDecision(freeUsedUp, thursdayAfternoon).kind, 'allowance_used');
    const upgraded = { ...freeUsedUp, plan: 'plus' as const };
    assert.equal(readWeekSpentMicros(upgraded, thursdayAfternoon), 900_000);
    assert.deepEqual(readSpendDecision(upgraded, thursdayAfternoon), { kind: 'allowed' });
    const plusUsedUp = buildWallet({ plan: 'plus', weekSpentMicros: 3_000_000 });
    assert.deepEqual(readSpendDecision({ ...plusUsedUp, plan: 'pro' }, thursdayAfternoon), { kind: 'allowed' });
    assert.deepEqual(readSpendDecision(plusUsedUp, thursdayAfternoon), {
      kind: 'allowance_used',
      plan: 'plus',
      resetsAt: nextMondayStart
    });
  });

  it('blocks a Pro user only at nine dollars', () => {
    const wallet = buildWallet({ plan: 'pro', weekSpentMicros: 8_999_999 });
    assert.deepEqual(readSpendDecision(wallet, thursdayAfternoon), { kind: 'allowed' });
    assert.equal(
      readSpendDecision({ ...wallet, weekSpentMicros: 9_000_000 }, thursdayAfternoon).kind,
      'allowance_used'
    );
  });
});

describe('addWeekSpend', () => {
  it('prices a recorded warm chat turn at 871 retail micros', () => {
    assert.equal(warmTurn.retailMicros, 871);
  });

  it('adds recorded usage to this week', () => {
    const wallet = buildWallet({ weekSpentMicros: 100_000 });
    assert.deepEqual(addWeekSpend(wallet, warmTurn.retailMicros, thursdayAfternoon), {
      weekStartAt: mondayStart,
      weekSpentMicros: 100_871
    });
  });

  it('starts a new week from zero when the wallet holds last week', () => {
    const lastWeek = buildWallet({ weekStartAt: Date.UTC(2026, 10, 30), weekSpentMicros: 750_000 });
    assert.deepEqual(addWeekSpend(lastWeek, warmTurn.retailMicros, thursdayAfternoon), {
      weekStartAt: mondayStart,
      weekSpentMicros: 871
    });
  });

  it('starts a new wallet with the first charge', () => {
    assert.deepEqual(addWeekSpend(null, 0, lastSecondOfSunday), { weekStartAt: mondayStart, weekSpentMicros: 0 });
  });
});
