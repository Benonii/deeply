import { v } from 'convex/values';
import { internalMutation, internalQuery, type MutationCtx, type QueryCtx } from './_generated/server';
import { isAdminUser } from './lib/admin';
import { readFreeStartLeftMicros, readMonthStartAt, readPeriodSpentMicros } from './lib/billingPolicy';
import { readSpendDecision, splitChargeByPayer } from './lib/billingPolicy';
import { readModelID } from './lib/model';
import { priceTranscription, priceUsage } from './lib/usagePrice';
import { recordUsageInput } from './lib/validators';
import { ensureWallet, getWallet } from './wallet';

import type { Doc } from './_generated/dataModel';
import type { RecordedUsage, RecordUsageInput, SpendDecision } from './lib/types';
import type { UsageCharge, UsagePortion } from './lib/types';

function priceFlat(flatMicros: number): UsageCharge {
  if (!Number.isSafeInteger(flatMicros) || flatMicros < 0)
    throw new Error(`flatMicros ${flatMicros} is not whole micros`);
  return { retailMicros: flatMicros, modelCostMicros: 0 };
}

function priceInput(input: RecordUsageInput): UsageCharge {
  if (input.flatMicros !== undefined) return priceFlat(input.flatMicros);
  if (input.transcriptionSeconds !== undefined) return priceTranscription(input.transcriptionSeconds);
  if (input.usage) return priceUsage(readModelID(input.modelId), input.usage);
  throw new Error(`usage ${input.ref} has no flatMicros, transcriptionSeconds or usage to price`);
}

function readCardReference(reference: string): string {
  return `${reference}:card`;
}

async function findUsageRow(context: QueryCtx, reference: string) {
  return await context.db
    .query('usage')
    .withIndex('by_ref', (indexRange) => indexRange.eq('ref', reference))
    .first();
}

function toPortion(row: Doc<'usage'>): UsagePortion {
  return { retailMicros: row.retailMicros, modelCostMicros: row.modelCostMicros, payer: row.payer };
}

async function readRecordedUsage(context: QueryCtx, reference: string): Promise<RecordedUsage | null> {
  const first = await findUsageRow(context, reference);
  if (!first) return null;
  const card = await findUsageRow(context, readCardReference(reference));
  const rows = card && card.userId === first.userId ? [first, card] : [first];
  return { isDuplicate: true, rows: rows.map(toPortion) };
}

async function applyPortions(context: MutationCtx, wallet: Doc<'wallets'>, portions: UsagePortion[], now: number) {
  const spentFree = portions.filter((portion) => portion.payer === 'free');
  const spentCard = portions.filter((portion) => portion.payer === 'card');
  const sumRetail = (list: UsagePortion[]) => list.reduce((total, portion) => total + portion.retailMicros, 0);
  await context.db.patch(wallet._id, {
    freeStartLeftMicros: readFreeStartLeftMicros(wallet) - sumRetail(spentFree),
    periodStartAt: readMonthStartAt(now),
    periodSpentMicros: readPeriodSpentMicros(wallet, now) + sumRetail(spentCard)
  });
}

export const record = internalMutation({
  args: recordUsageInput,
  handler: async (context, input): Promise<RecordedUsage> => {
    const recorded = await readRecordedUsage(context, input.ref);
    if (recorded) return recorded;
    const charge = priceInput(input);
    const isAdmin = await isAdminUser(context, input.userId);
    const billedCharge = isAdmin ? { ...charge, retailMicros: 0 } : charge;
    const wallet = await ensureWallet(context, input.userId);
    const portions = splitChargeByPayer(billedCharge, readFreeStartLeftMicros(wallet));
    for (const [index, portion] of portions.entries()) {
      const reference = index === 0 ? input.ref : readCardReference(input.ref);
      await context.db.insert('usage', { userId: input.userId, kind: input.kind, ref: reference, ...portion });
    }
    await applyPortions(context, wallet, portions, Date.now());
    return { isDuplicate: false, rows: portions };
  }
});

export async function readSpendDecisionForUser(context: QueryCtx, userId: string): Promise<SpendDecision> {
  return readSpendDecision(await getWallet(context, userId), Date.now());
}

export const checkSpend = internalQuery({
  args: { userId: v.string() },
  handler: async (context, { userId }) => await readSpendDecisionForUser(context, userId)
});
