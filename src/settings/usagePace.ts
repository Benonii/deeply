import type { SpendingView } from '../types';

const DAYS_IN_WEEK = 7;

const WEEK_LENGTH_MS = DAYS_IN_WEEK * 24 * 60 * 60 * 1000;

export type UsagePace =
  | { kind: 'used'; resetsAt: number }
  | { kind: 'onTrack'; resetsAt: number }
  | { kind: 'ahead'; runsOutAt: number };

export interface WeekProgress {
  usedPercent: number;
  elapsedPercent: number;
  dayOfWeek: number;
}

function clampFraction(fraction: number): number {
  return Math.min(1, Math.max(0, fraction));
}

function readWeekStartAt(spending: SpendingView): number {
  return spending.resetsAt - WEEK_LENGTH_MS;
}

function readUsedFraction(spending: SpendingView): number {
  if (spending.weeklyAllowanceMicros <= 0) return 1;
  return clampFraction(spending.weekSpentMicros / spending.weeklyAllowanceMicros);
}

function readElapsedFraction(spending: SpendingView, now: number): number {
  return clampFraction((now - readWeekStartAt(spending)) / WEEK_LENGTH_MS);
}

export function readWeekProgress(spending: SpendingView, now: number): WeekProgress {
  const elapsedFraction = readElapsedFraction(spending, now);
  return {
    usedPercent: Math.round(readUsedFraction(spending) * 100),
    elapsedPercent: Math.round(elapsedFraction * 100),
    dayOfWeek: Math.min(DAYS_IN_WEEK, Math.floor(elapsedFraction * DAYS_IN_WEEK) + 1)
  };
}

export function readUsagePace(spending: SpendingView, now: number): UsagePace {
  if (spending.decision.kind === 'allowance_used') return { kind: 'used', resetsAt: spending.resetsAt };
  const usedFraction = readUsedFraction(spending);
  if (usedFraction <= readElapsedFraction(spending, now)) return { kind: 'onTrack', resetsAt: spending.resetsAt };
  const weekStartAt = readWeekStartAt(spending);
  const runsOutAt = weekStartAt + (now - weekStartAt) / usedFraction;
  if (runsOutAt >= spending.resetsAt) return { kind: 'onTrack', resetsAt: spending.resetsAt };
  return { kind: 'ahead', runsOutAt };
}

function formatWeekday(moment: number, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone }).format(moment);
}

export function formatResetMoment(resetsAt: number, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long', hour: 'numeric', minute: '2-digit', timeZone }).format(
    resetsAt
  );
}

export function formatUsagePace(pace: UsagePace, timeZone?: string): string {
  if (pace.kind === 'used')
    return `You've used this week's limit. It resets ${formatWeekday(pace.resetsAt, timeZone)}.`;
  if (pace.kind === 'onTrack')
    return `On track. You should reach ${formatWeekday(pace.resetsAt, timeZone)}'s reset with room to spare.`;
  return `At this pace you'll reach your limit around ${formatWeekday(pace.runsOutAt, timeZone)}.`;
}
