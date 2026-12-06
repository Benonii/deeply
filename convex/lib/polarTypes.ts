import type { z } from 'zod';
import type { Id } from '../_generated/dataModel';
import type { POLAR_API_URLS } from './polarCatalog';
import type { polarSubscriptionStatus } from './polarValidators';

export type PolarServer = keyof typeof POLAR_API_URLS;

export type PolarSubscriptionStatus = z.infer<typeof polarSubscriptionStatus>;

export interface PolarRequest {
  method: 'GET' | 'POST' | 'PATCH';
  path: string;
  body?: unknown;
}

export type PolarResponse = { kind: 'accepted'; body: unknown } | { kind: 'failed'; status: number; message: string };

export type BillingLinkResult = { url: string } | { error: string };

export interface UnreportedUsageRow {
  id: Id<'usage'>;
  userId: string;
  retailMicros: number;
}

export interface UsageWindow {
  windowStartAt: number;
  rows: UnreportedUsageRow[];
}

export interface UsageEvent {
  name: string;
  external_customer_id: string;
  external_id: string;
  metadata: Record<string, number>;
}

export interface ReportableUsage {
  event: UsageEvent;
  rowIds: Id<'usage'>[];
}
