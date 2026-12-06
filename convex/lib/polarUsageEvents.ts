import { USAGE_EVENT_AMOUNT_KEY, USAGE_EVENT_NAME } from './polarCatalog';

import type { ReportableUsage, UnreportedUsageRow, UsageWindow } from './polarTypes';

export const USAGE_WINDOW_MS = 15 * 60 * 1000;

export const USAGE_SETTLE_MS = 2 * 60 * 1000;

export const EVENTS_PER_INGEST = 100;

const HASH_BYTES = 16;

const encoder = new TextEncoder();

export function readUsageWindowStartAt(time: number): number {
  return time - (time % USAGE_WINDOW_MS);
}

export function isUsageWindowClosed(windowStartAt: number, now: number): boolean {
  return windowStartAt + USAGE_WINDOW_MS + USAGE_SETTLE_MS <= now;
}

async function hashRowIds(rowIds: string[]): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode([...rowIds].sort().join(',')));
  return Array.from(new Uint8Array(digest).slice(0, HASH_BYTES), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function groupRowsByUser(rows: UnreportedUsageRow[]): Map<string, UnreportedUsageRow[]> {
  const rowsByUser = new Map<string, UnreportedUsageRow[]>();
  for (const row of rows) rowsByUser.set(row.userId, [...(rowsByUser.get(row.userId) ?? []), row]);
  return rowsByUser;
}

async function buildUserUsage(userId: string, rows: UnreportedUsageRow[]): Promise<ReportableUsage> {
  const rowIds = rows.map((row) => row.id);
  const retailMicros = rows.reduce((total, row) => total + row.retailMicros, 0);
  return {
    rowIds,
    event: {
      name: USAGE_EVENT_NAME,
      external_customer_id: userId,
      external_id: `${USAGE_EVENT_NAME}:${userId}:${await hashRowIds(rowIds)}`,
      metadata: { [USAGE_EVENT_AMOUNT_KEY]: retailMicros }
    }
  };
}

export async function buildUsageEvents(window: UsageWindow): Promise<ReportableUsage[]> {
  const rowsByUser = groupRowsByUser(window.rows);
  return await Promise.all([...rowsByUser].map(([userId, rows]) => buildUserUsage(userId, rows)));
}

export function splitUsageIntoBatches(usages: ReportableUsage[], batchSize: number): ReportableUsage[][] {
  const batches: ReportableUsage[][] = [];
  for (let start = 0; start < usages.length; start += batchSize) batches.push(usages.slice(start, start + batchSize));
  return batches;
}
