import { internal } from '../_generated/api';
import { readTurnRateMessage } from '../lib/chat';
import { buildTranscriptionHints, VOICE_UNAVAILABLE_MESSAGE } from '../lib/voice';
import { rateLimiter } from '../rateLimits';
import { textResponse } from './endpoint';
import { admitTurn } from './meter';

import type { ActionCtx } from '../_generated/server';

export async function readVoiceLimitProblem(actionContext: ActionCtx, userId: string): Promise<Response | null> {
  const admission = await admitTurn(actionContext, userId);
  if (admission.kind === 'spend') return textResponse(402, admission.message);
  if (admission.kind === 'rate') return textResponse(429, readTurnRateMessage(admission.retryAfterMs));
  const everyone = await rateLimiter.limit(actionContext, 'transcribeGlobal');
  return everyone.ok ? null : textResponse(429, VOICE_UNAVAILABLE_MESSAGE);
}

export async function readVoiceHints(actionContext: ActionCtx, userId: string, chatId: string | null) {
  if (!chatId) return null;
  const course = await actionContext.runQuery(internal.chat.transcribeHints.read, { ownerId: userId, chatId });
  return buildTranscriptionHints(course);
}
