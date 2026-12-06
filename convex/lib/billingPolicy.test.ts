import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DEFAULT_MONTHLY_CAP_MICROS, FREE_START_MICROS, readMonthStartAt } from './billingPolicy';
import {
  readFreeStartFromCredits,
  readPeriodSpentMicros,
  readSpendDecision,
  splitChargeByPayer
} from './billingPolicy';
import { priceUsage } from './usagePrice';

import type { SpendWallet } from './types';

const now = Date.UTC(2026, 11, 6, 15, 30);
const decemberStart = Date.UTC(2026, 11, 1);
const novemberStart = Date.UTC(2026, 10, 1);
const warmTurn = priceUsage('gpt-6-luna', {
  inputTokens: 10348,
  inputTokenDetails: { cacheReadTokens: 10345 },
  outputTokens: 141
});
const coldTurn = priceUsage('gpt-6-luna', { inputTokens: 4284, inputTokenDetails: {}, outputTokens: 312 });

function buildWallet(fields: Partial<SpendWallet>): SpendWallet {
  return { freeStartLeftMicros: 0, billingStatus: 'active', periodStartAt: decemberStart, ...fields };
}

describe('readSpendDecision', () => {
  it('lets a user with no wallet spend the free start', () => {
    assert.deepEqual(readSpendDecision(null, now), { kind: 'allowed', payer: 'free' });
  });

  it('treats an old wallet without the field as a full free start', () => {
    assert.deepEqual(readSpendDecision({}, now), { kind: 'allowed', payer: 'free' });
  });

  it('keeps the free start open while any of it is left', () => {
    assert.deepEqual(readSpendDecision(buildWallet({ freeStartLeftMicros: 1 }), now), {
      kind: 'allowed',
      payer: 'free'
    });
  });

  it('asks for a card once the free start is gone', () => {
    assert.deepEqual(readSpendDecision(buildWallet({ billingStatus: 'free' }), now), { kind: 'needs_card' });
    assert.deepEqual(readSpendDecision(buildWallet({ billingStatus: undefined }), now), { kind: 'needs_card' });
    assert.deepEqual(readSpendDecision(buildWallet({ billingStatus: 'canceled' }), now), { kind: 'needs_card' });
  });

  it('bills the card while this month is under the default cap', () => {
    const wallet = buildWallet({ periodSpentMicros: DEFAULT_MONTHLY_CAP_MICROS - warmTurn.retailMicros });
    assert.deepEqual(readSpendDecision(wallet, now), { kind: 'allowed', payer: 'card' });
  });

  it('stops at the cap the user set', () => {
    const wallet = buildWallet({ monthlyCapMicros: 2_000_000, periodSpentMicros: 2_000_000 });
    assert.deepEqual(readSpendDecision(wallet, now), { kind: 'cap_reached', capMicros: 2_000_000 });
  });

  it('stops past the default cap after the last turn crossed it', () => {
    const wallet = buildWallet({ periodSpentMicros: DEFAULT_MONTHLY_CAP_MICROS + coldTurn.retailMicros });
    assert.deepEqual(readSpendDecision(wallet, now), { kind: 'cap_reached', capMicros: DEFAULT_MONTHLY_CAP_MICROS });
  });

  it('opens a new month even when last month ended at the cap', () => {
    const wallet = buildWallet({ periodStartAt: novemberStart, periodSpentMicros: DEFAULT_MONTHLY_CAP_MICROS });
    assert.deepEqual(readSpendDecision(wallet, now), { kind: 'allowed', payer: 'card' });
  });

  it('blocks a past due card', () => {
    assert.deepEqual(readSpendDecision(buildWallet({ billingStatus: 'past_due' }), now), { kind: 'past_due' });
  });
});

describe('readMonthStartAt', () => {
  it('starts the month at midnight UTC on the first', () => {
    assert.equal(readMonthStartAt(now), decemberStart);
    assert.equal(readMonthStartAt(Date.UTC(2027, 0, 1) - 1), decemberStart);
    assert.equal(readMonthStartAt(Date.UTC(2027, 0, 1)), Date.UTC(2027, 0, 1));
  });

  it('counts last month as nothing spent this month', () => {
    const wallet = buildWallet({ periodStartAt: novemberStart, periodSpentMicros: 4_000_000 });
    assert.equal(readPeriodSpentMicros(wallet, now), 0);
    assert.equal(readPeriodSpentMicros({ ...wallet, periodStartAt: decemberStart }, now), 4_000_000);
  });
});

describe('splitChargeByPayer', () => {
  it('takes a turn from the free start when enough is left', () => {
    assert.deepEqual(splitChargeByPayer(warmTurn, FREE_START_MICROS), [{ ...warmTurn, payer: 'free' }]);
  });

  it('bills the card when the free start is gone', () => {
    assert.deepEqual(splitChargeByPayer(coldTurn, 0), [{ ...coldTurn, payer: 'card' }]);
  });

  it('splits a turn that crosses the end of the free start', () => {
    assert.deepEqual(splitChargeByPayer(coldTurn, 1000), [
      { retailMicros: 1000, modelCostMicros: 200, payer: 'free' },
      { retailMicros: 1922, modelCostMicros: 384, payer: 'card' }
    ]);
  });

  it('keeps a zero charge on the free start', () => {
    assert.deepEqual(splitChargeByPayer({ retailMicros: 0, modelCostMicros: 584 }, 0), [
      { retailMicros: 0, modelCostMicros: 584, payer: 'free' }
    ]);
  });
});

describe('readFreeStartFromCredits', () => {
  it('gives old credit balances at least the full free start', () => {
    assert.equal(readFreeStartFromCredits(0), FREE_START_MICROS);
    assert.equal(readFreeStartFromCredits(60), FREE_START_MICROS);
    assert.equal(readFreeStartFromCredits(300), 4_500_000);
    assert.equal(readFreeStartFromCredits(-5), FREE_START_MICROS);
  });
});
