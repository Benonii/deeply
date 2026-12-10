import type { Plan, PlanOffer, SpendingView, WeeklyUsage } from '../types';

export const AVERAGE_MESSAGE_MICROS = 900;

export const FREE_PLAN_TEXT = 'free use every week';

export const PLAN_NAMES: Record<Plan, string> = { free: 'Free', plus: 'Plus', pro: 'Pro' };

export const PLAN_OFFERS: PlanOffer[] = [
  { plan: 'plus', monthlyPriceCents: 800, allowanceMultiple: 4 },
  { plan: 'pro', monthlyPriceCents: 2000, allowanceMultiple: 12 }
];

const NOTE_USED_TENTHS = 8;

const wholeDollarsFormat = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0
});

function readMicrosLeft({ weeklyAllowanceMicros, weekSpentMicros }: WeeklyUsage): number {
  return Math.max(0, weeklyAllowanceMicros - weekSpentMicros);
}

export function readPercentLeft(usage: WeeklyUsage): number {
  if (usage.weeklyAllowanceMicros <= 0) return 0;
  return Math.min(100, Math.floor((readMicrosLeft(usage) * 100) / usage.weeklyAllowanceMicros));
}

export function readMessagesLeft(usage: WeeklyUsage): number {
  return Math.floor(readMicrosLeft(usage) / AVERAGE_MESSAGE_MICROS);
}

export function formatMessagesLeft(usage: WeeklyUsage): string | null {
  const messagesLeft = readMessagesLeft(usage);
  if (messagesLeft === 0) return null;
  return `About ${messagesLeft.toLocaleString('en-US')} ${messagesLeft === 1 ? 'message' : 'messages'} left`;
}

export function isNearAllowanceEnd(spending: SpendingView): boolean {
  if (spending.decision.kind !== 'allowed') return false;
  return spending.weekSpentMicros * 10 >= spending.weeklyAllowanceMicros * NOTE_USED_TENTHS;
}

export function formatResetWeekday(resetsAt: number, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone }).format(resetsAt);
}

export function formatResetDate(resetsAt: number, timeZone?: string): string {
  const format = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone });
  return format.format(resetsAt);
}

export function formatAllowanceNote(spending: SpendingView, timeZone?: string): string {
  const weekday = formatResetWeekday(spending.resetsAt, timeZone);
  return `${readPercentLeft(spending)}% of this week's allowance left. Resets ${weekday}.`;
}

export function formatAllowanceUsedMessage(plan: Plan): string {
  const allowanceName = plan === 'free' ? 'free' : PLAN_NAMES[plan];
  return `You've used this week's ${allowanceName} allowance. It resets Monday.`;
}

export function formatMonthlyPrice(cents: number): string {
  return `${wholeDollarsFormat.format(cents / 100)}/month`;
}

export const FREE_PLAN_DETAIL = 'Weekly allowance, no card';

export function formatPlanDetail(offer: PlanOffer): string {
  return `${formatMonthlyPrice(offer.monthlyPriceCents)} · ${offer.allowanceMultiple}x the free allowance`;
}
