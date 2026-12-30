import type { CostAlertInput, EmailMessage, FreeCostSummary, UserCost } from './types';

export const COST_ALERT_THRESHOLDS_MICROS = [5_000_000, 20_000_000];

const TOP_USER_COUNT = 5;

const MICROS_PER_DOLLAR = 1_000_000;

function formatDollars(micros: number): string {
  return `$${(micros / MICROS_PER_DOLLAR).toFixed(2)}`;
}

export function addCostsByUser(costsByUser: Record<string, number>, rows: UserCost[]): Record<string, number> {
  const totals = { ...costsByUser };
  for (const row of rows) totals[row.userId] = (totals[row.userId] ?? 0) + row.modelCostMicros;
  return totals;
}

export function summarizeFreeCost(costsByUser: Record<string, number>): FreeCostSummary {
  const userCosts = Object.entries(costsByUser).map(([userId, modelCostMicros]) => ({ userId, modelCostMicros }));
  const sortedCosts = userCosts.sort((left, right) => right.modelCostMicros - left.modelCostMicros);
  return {
    totalModelCostMicros: userCosts.reduce((total, userCost) => total + userCost.modelCostMicros, 0),
    activeUserCount: userCosts.length,
    topUsers: sortedCosts.slice(0, TOP_USER_COUNT)
  };
}

export function listThresholdsToSend(totalModelCostMicros: number, sentThresholds: number[]): number[] {
  return COST_ALERT_THRESHOLDS_MICROS.filter(
    (threshold) => totalModelCostMicros >= threshold && !sentThresholds.includes(threshold)
  );
}

export function buildCostAlertEmail(input: CostAlertInput): Pick<EmailMessage, 'subject' | 'text'> {
  const { summary, thresholdMicros, dayStartAt, emailsByUser } = input;
  const day = new Date(dayStartAt).toISOString().slice(0, 10);
  const topLines = summary.topUsers.map(
    (userCost, index) =>
      `${index + 1}. ${emailsByUser[userCost.userId] ?? userCost.userId}  ${formatDollars(userCost.modelCostMicros)}`
  );
  return {
    subject: `Deeply free AI cost passed ${formatDollars(thresholdMicros)} today`,
    text: [
      `Free AI cost today (${day}, since 00:00 UTC): ${formatDollars(summary.totalModelCostMicros)}`,
      `Active free users: ${summary.activeUserCount}`,
      '',
      'Top 5 users by cost:',
      ...topLines
    ].join('\n')
  };
}
