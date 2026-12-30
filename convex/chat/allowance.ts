import { query } from '../_generated/server';
import { currentUser } from '../auth';
import { readSpendDecision } from '../lib/billingPolicy';
import { readSpendDecisionForUser } from '../usage';

import type { ChatTurnAllowance } from '../lib/types';

export const mine = query({
  args: {},
  handler: async (context): Promise<ChatTurnAllowance> => {
    const user = await currentUser(context);
    if (!user) return { decision: readSpendDecision(null, Date.now()) };
    return { decision: await readSpendDecisionForUser(context, String(user._id)) };
  }
});
