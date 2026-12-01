import { internal } from '../_generated/api';
import { formatWait, readMessageCapMessage } from '../lib/chat';
import { buildTranscriptionHints, readVoiceCapMessage, VOICE_UNAVAILABLE_MESSAGE } from '../lib/voice';
import { rateLimiter } from '../rateLimits';
import { textResponse } from './endpoint';

import type { ActionCtx } from '../_generated/server';

export async function readVoiceLimitProblem(actionContext: ActionCtx, userId: string): Promise<Response | null> {
  const allowance = await rateLimiter.check(actionContext, 'chatMessageDaily', { key: userId });
  if (!allowance.ok) return textResponse(429, readMessageCapMessage(allowance.retryAfter));
  const mine = await rateLimiter.limit(actionContext, 'transcribeDaily', { key: userId });
  if (!mine.ok) return textResponse(429, readVoiceCapMessage(formatWait(mine.retryAfter)));
  const everyone = await rateLimiter.limit(actionContext, 'transcribeGlobal');
  if (everyone.ok) return null;
  await refundVoiceUse(actionContext, userId);
  return textResponse(429, VOICE_UNAVAILABLE_MESSAGE);
}

export async function refundVoiceUse(actionContext: ActionCtx, userId: string) {
  await rateLimiter.credit(actionContext, 'transcribeDaily', { key: userId, count: 1 });
}

export async function readVoiceHints(actionContext: ActionCtx, userId: string, chatId: string | null) {
  if (!chatId) return null;
  const course = await actionContext.runQuery(internal.chat.transcribeHints.read, { ownerId: userId, chatId });
  return buildTranscriptionHints(course);
}
