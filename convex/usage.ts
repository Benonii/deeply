import { v } from 'convex/values';
import { internalMutation, internalQuery, type QueryCtx } from './_generated/server';
import { isAdminUser } from './lib/admin';
import { addWeekSpend, readPlan, readSpendDecision } from './lib/billingPolicy';
import { readModelID } from './lib/model';
import { priceTranscription, priceUsage } from './lib/usagePrice';
import { recordUsageInput } from './lib/validators';
import { ensureWallet, getWallet } from './wallet';

import type { RecordedUsage, RecordUsageInput, SpendDecision, UsageCharge } from './lib/types';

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

export const record = internalMutation({
  args: recordUsageInput,
  handler: async (context, input): Promise<RecordedUsage> => {
    const existing = await context.db
      .query('usage')
      .withIndex('by_ref', (indexRange) => indexRange.eq('ref', input.ref))
      .first();
    if (existing)
      return { isDuplicate: true, retailMicros: existing.retailMicros, modelCostMicros: existing.modelCostMicros };
    const charge = priceInput(input);
    const isAdmin = await isAdminUser(context, input.userId);
    const billedCharge = isAdmin ? { ...charge, retailMicros: 0 } : charge;
    const wallet = await ensureWallet(context, input.userId);
    const plan = readPlan(wallet);
    await context.db.insert('usage', { userId: input.userId, kind: input.kind, ref: input.ref, plan, ...billedCharge });
    await context.db.patch(wallet._id, addWeekSpend(wallet, billedCharge.retailMicros, Date.now()));
    return { isDuplicate: false, ...billedCharge };
  }
});

export async function readSpendDecisionForUser(context: QueryCtx, userId: string): Promise<SpendDecision> {
  return readSpendDecision(await getWallet(context, userId), Date.now());
}

export const checkSpend = internalQuery({
  args: { userId: v.string() },
  handler: async (context, { userId }) => await readSpendDecisionForUser(context, userId)
});
