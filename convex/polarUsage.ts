import { v } from 'convex/values';
import { internal } from './_generated/api';
import { internalAction, internalMutation, internalQuery, type ActionCtx } from './_generated/server';
import { requestPolar } from './lib/polarApi';
import { buildUsageEvents, EVENTS_PER_INGEST, isUsageWindowClosed } from './lib/polarUsageEvents';
import { readUsageWindowStartAt, splitUsageIntoBatches, USAGE_WINDOW_MS } from './lib/polarUsageEvents';
import { polarIngestResult } from './lib/polarValidators';

import type { ReportableUsage, UsageWindow } from './lib/polarTypes';

const WINDOWS_PER_RUN = 8;

export const readOldestClosedWindow = internalQuery({
  args: { now: v.number() },
  handler: async (context, { now }): Promise<UsageWindow | null> => {
    const oldest = await context.db
      .query('usage')
      .withIndex('by_payer_reported', (indexRange) => indexRange.eq('payer', 'card').eq('reportedAt', undefined))
      .first();
    if (!oldest) return null;
    const windowStartAt = readUsageWindowStartAt(oldest._creationTime);
    if (!isUsageWindowClosed(windowStartAt, now)) return null;
    const rows = await context.db
      .query('usage')
      .withIndex('by_payer_reported', (indexRange) =>
        indexRange
          .eq('payer', 'card')
          .eq('reportedAt', undefined)
          .gte('_creationTime', windowStartAt)
          .lt('_creationTime', windowStartAt + USAGE_WINDOW_MS)
      )
      .collect();
    return {
      windowStartAt,
      rows: rows.map((row) => ({ id: row._id, userId: row.userId, retailMicros: row.retailMicros }))
    };
  }
});

export const markReported = internalMutation({
  args: { rowIds: v.array(v.id('usage')), reportedAt: v.number() },
  handler: async (context, { rowIds, reportedAt }) => {
    for (const rowId of rowIds) {
      const row = await context.db.get(rowId);
      if (row && row.reportedAt === undefined) await context.db.patch(rowId, { reportedAt });
    }
  }
});

async function sendUsageBatch(context: ActionCtx, batch: ReportableUsage[]): Promise<boolean> {
  const response = await requestPolar({
    method: 'POST',
    path: '/v1/events/ingest',
    body: { events: batch.map((usage) => usage.event) }
  });
  if (response.kind === 'failed') {
    console.error('Polar usage ingest failed', { status: response.status, message: response.message });
    return false;
  }
  const ingestCounts = polarIngestResult.parse(response.body);
  console.log('Polar usage ingest accepted', { events: batch.length, ...ingestCounts });
  const rowIds = batch.flatMap((usage) => usage.rowIds);
  await context.runMutation(internal.polarUsage.markReported, { rowIds, reportedAt: Date.now() });
  return true;
}

async function reportWindow(context: ActionCtx, window: UsageWindow): Promise<boolean> {
  const usages = await buildUsageEvents(window);
  for (const batch of splitUsageIntoBatches(usages, EVENTS_PER_INGEST))
    if (!(await sendUsageBatch(context, batch))) return false;
  return true;
}

export const reportUsage = internalAction({
  args: {},
  handler: async (context) => {
    for (let windowCount = 0; windowCount < WINDOWS_PER_RUN; windowCount++) {
      const window = await context.runQuery(internal.polarUsage.readOldestClosedWindow, { now: Date.now() });
      if (!window) return;
      if (!(await reportWindow(context, window))) return;
    }
  }
});
