import { v } from 'convex/values';
import { internal } from './_generated/api';
import { internalAction, internalMutation, internalQuery, type ActionCtx, type QueryCtx } from './_generated/server';
import { authComponent } from './auth';
import { readDayStartAt } from './lib/billingPolicy';
import { addCostsByUser, buildCostAlertEmail, listThresholdsToSend, summarizeFreeCost } from './lib/costAlerts';
import { sendResendEmail } from './lib/resendEmail';

import type { CostAlertDelivery, CostAlertInput, CostCheckResult } from './lib/types';
import type { FreeCostSummary, FreeUsagePage } from './lib/types';

const USAGE_ROWS_PER_PAGE = 4000;

const DEFAULT_SENDER = 'Deeply <onboarding@resend.dev>';

const costAlertKey = { dayStartAt: v.number(), thresholdMicros: v.number() };

async function findCostAlert(context: QueryCtx, dayStartAt: number, thresholdMicros: number) {
  return await context.db
    .query('costAlerts')
    .withIndex('by_day_threshold', (indexRange) =>
      indexRange.eq('dayStartAt', dayStartAt).eq('thresholdMicros', thresholdMicros)
    )
    .first();
}

export const readFreeUsagePage = internalQuery({
  args: { dayStartAt: v.number(), cursor: v.union(v.string(), v.null()) },
  handler: async (context, { dayStartAt, cursor }): Promise<FreeUsagePage> => {
    const page = await context.db
      .query('usage')
      .withIndex('by_plan', (indexRange) => indexRange.eq('plan', 'free').gte('_creationTime', dayStartAt))
      .paginate({ cursor, numItems: USAGE_ROWS_PER_PAGE });
    return {
      rows: page.page.map((row) => ({ userId: row.userId, modelCostMicros: row.modelCostMicros })),
      continueCursor: page.continueCursor,
      isDone: page.isDone
    };
  }
});

export const listSentThresholds = internalQuery({
  args: { dayStartAt: v.number() },
  handler: async (context, { dayStartAt }) => {
    const alerts = await context.db
      .query('costAlerts')
      .withIndex('by_day_threshold', (indexRange) => indexRange.eq('dayStartAt', dayStartAt))
      .collect();
    return alerts.map((alert) => alert.thresholdMicros);
  }
});

export const readUserEmails = internalQuery({
  args: { userIds: v.array(v.string()) },
  handler: async (context, { userIds }) => {
    const emailsByUser: Record<string, string> = {};
    for (const userId of userIds) {
      const user = await authComponent.getAnyUserById(context, userId);
      if (user?.email) emailsByUser[userId] = user.email;
    }
    return emailsByUser;
  }
});

export const claimCostAlert = internalMutation({
  args: costAlertKey,
  handler: async (context, { dayStartAt, thresholdMicros }) => {
    if (await findCostAlert(context, dayStartAt, thresholdMicros)) return false;
    await context.db.insert('costAlerts', { dayStartAt, thresholdMicros });
    return true;
  }
});

export const releaseCostAlert = internalMutation({
  args: costAlertKey,
  handler: async (context, { dayStartAt, thresholdMicros }) => {
    const alert = await findCostAlert(context, dayStartAt, thresholdMicros);
    if (alert) await context.db.delete(alert._id);
  }
});

async function sumFreeCostToday(context: ActionCtx, dayStartAt: number): Promise<FreeCostSummary> {
  let costsByUser: Record<string, number> = {};
  let cursor: string | null = null;
  for (;;) {
    const page: FreeUsagePage = await context.runQuery(internal.costAlerts.readFreeUsagePage, { dayStartAt, cursor });
    costsByUser = addCostsByUser(costsByUser, page.rows);
    if (page.isDone) return summarizeFreeCost(costsByUser);
    cursor = page.continueCursor;
  }
}

function readCostAlertDelivery(): CostAlertDelivery | null {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.COST_ALERT_EMAIL;
  if (!apiKey || !to) return null;
  return { apiKey, to, from: process.env.COST_ALERT_FROM ?? DEFAULT_SENDER };
}

async function sendCostAlert(context: ActionCtx, delivery: CostAlertDelivery, alert: CostAlertInput): Promise<boolean> {
  const alertKey = { dayStartAt: alert.dayStartAt, thresholdMicros: alert.thresholdMicros };
  if (!(await context.runMutation(internal.costAlerts.claimCostAlert, alertKey))) return false;
  const email = { from: delivery.from, to: delivery.to, ...buildCostAlertEmail(alert) };
  const sendResult = await sendResendEmail(email, delivery.apiKey);
  if (sendResult.kind === 'sent') return true;
  console.error('Cost alert email failed; the next hourly check retries', { ...alertKey, reason: sendResult.message });
  await context.runMutation(internal.costAlerts.releaseCostAlert, alertKey);
  return false;
}

export const checkFreeCost = internalAction({
  args: {},
  handler: async (context): Promise<CostCheckResult> => {
    const dayStartAt = readDayStartAt(Date.now());
    const summary = await sumFreeCostToday(context, dayStartAt);
    const sent = await context.runQuery(internal.costAlerts.listSentThresholds, { dayStartAt });
    const thresholds = listThresholdsToSend(summary.totalModelCostMicros, sent);
    const { totalModelCostMicros, activeUserCount } = summary;
    const sentThresholds: number[] = [];
    if (thresholds.length === 0) return { totalModelCostMicros, activeUserCount, sentThresholds };
    const delivery = readCostAlertDelivery();
    if (!delivery) {
      console.error('Free AI cost passed an alert level, but RESEND_API_KEY or COST_ALERT_EMAIL is not set', {
        totalModelCostMicros,
        thresholds
      });
      return { totalModelCostMicros, activeUserCount, sentThresholds };
    }
    const userIds = summary.topUsers.map((userCost) => userCost.userId);
    const emailsByUser = await context.runQuery(internal.costAlerts.readUserEmails, { userIds });
    for (const thresholdMicros of thresholds) {
      const alert = { summary, thresholdMicros, dayStartAt, emailsByUser };
      if (await sendCostAlert(context, delivery, alert)) sentThresholds.push(thresholdMicros);
    }
    return { totalModelCostMicros, activeUserCount, sentThresholds };
  }
});
