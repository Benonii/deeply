import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { addCostsByUser, buildCostAlertEmail, listThresholdsToSend, summarizeFreeCost } from './costAlerts';

const dayStartAt = Date.UTC(2026, 11, 10);

const firstPage = [
  { userId: 'user-a', modelCostMicros: 1_200_000 },
  { userId: 'user-b', modelCostMicros: 900_000 },
  { userId: 'user-a', modelCostMicros: 300_000 },
  { userId: 'user-c', modelCostMicros: 0 }
];

const secondPage = [
  { userId: 'user-d', modelCostMicros: 1_000_000 },
  { userId: 'user-e', modelCostMicros: 800_000 },
  { userId: 'user-f', modelCostMicros: 700_000 },
  { userId: 'user-g', modelCostMicros: 174 }
];

describe('summarizeFreeCost', () => {
  it('sums cost across pages, counts every active user and ranks the top 5', () => {
    const costsByUser = addCostsByUser(addCostsByUser({}, firstPage), secondPage);
    assert.deepEqual(summarizeFreeCost(costsByUser), {
      totalModelCostMicros: 4_900_174,
      activeUserCount: 7,
      topUsers: [
        { userId: 'user-a', modelCostMicros: 1_500_000 },
        { userId: 'user-d', modelCostMicros: 1_000_000 },
        { userId: 'user-b', modelCostMicros: 900_000 },
        { userId: 'user-e', modelCostMicros: 800_000 },
        { userId: 'user-f', modelCostMicros: 700_000 }
      ]
    });
  });

  it('reports a quiet day as nothing', () => {
    assert.deepEqual(summarizeFreeCost({}), { totalModelCostMicros: 0, activeUserCount: 0, topUsers: [] });
  });
});

describe('listThresholdsToSend', () => {
  it('sends nothing under five dollars', () => {
    assert.deepEqual(listThresholdsToSend(4_999_999, []), []);
  });

  it('sends five dollars once, at exactly five dollars', () => {
    assert.deepEqual(listThresholdsToSend(5_000_000, []), [5_000_000]);
    assert.deepEqual(listThresholdsToSend(7_000_000, [5_000_000]), []);
  });

  it('sends twenty dollars after five, and both when one hour crossed both', () => {
    assert.deepEqual(listThresholdsToSend(20_000_000, [5_000_000]), [20_000_000]);
    assert.deepEqual(listThresholdsToSend(21_000_000, []), [5_000_000, 20_000_000]);
    assert.deepEqual(listThresholdsToSend(50_000_000, [5_000_000, 20_000_000]), []);
  });
});

describe('buildCostAlertEmail', () => {
  it('writes the day cost, active users and top users by email in plain text', () => {
    const summary = summarizeFreeCost({ 'user-a': 3_456_789, 'user-b': 1_600_000, 'user-c': 1000 });
    const email = buildCostAlertEmail({
      summary,
      thresholdMicros: 5_000_000,
      dayStartAt,
      emailsByUser: { 'user-a': 'a@example.com', 'user-b': 'b@example.com' }
    });
    assert.equal(email.subject, 'Deeply free AI cost passed $5.00 today');
    assert.equal(
      email.text,
      [
        'Free AI cost today (2026-12-10, since 00:00 UTC): $5.06',
        'Active free users: 3',
        '',
        'Top 5 users by cost:',
        '1. a@example.com  $3.46',
        '2. b@example.com  $1.60',
        '3. user-c  $0.00'
      ].join('\n')
    );
  });
});
