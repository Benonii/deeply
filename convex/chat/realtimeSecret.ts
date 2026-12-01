import { httpAction } from '../_generated/server';
import { CHAT_ID_HEADER } from '../lib/chat';
import { buildRealtimeSecretRequest, VOICE_SIGNED_OUT_MESSAGE, VOICE_UNAVAILABLE_MESSAGE } from '../lib/voice';
import { readUserId, textResponse } from './endpoint';
import { realtimeClientSecretSchema } from './validators';
import { readVoiceHints, readVoiceLimitProblem, refundVoiceUse } from './voiceAccess';

import type { TranscriptionHints } from '../lib/types';

const CLIENT_SECRETS_URL = 'https://api.openai.com/v1/realtime/client_secrets';

async function createClientSecret(hints: TranscriptionHints | null) {
  const response = await fetch(CLIENT_SECRETS_URL, {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY ?? ''}`, 'content-type': 'application/json' },
    body: JSON.stringify(buildRealtimeSecretRequest(hints))
  });
  if (!response.ok) throw new Error(`client secret ${response.status}: ${(await response.text()).slice(0, 300)}`);
  return realtimeClientSecretSchema.parse(await response.json());
}

export const handleRealtimeSecretRequest = httpAction(async (actionContext, request) => {
  const userId = await readUserId(actionContext);
  if (!userId) return textResponse(401, VOICE_SIGNED_OUT_MESSAGE);

  const limitProblem = await readVoiceLimitProblem(actionContext, userId);
  if (limitProblem) return limitProblem;

  try {
    const hints = await readVoiceHints(actionContext, userId, request.headers.get(CHAT_ID_HEADER));
    const secret = await createClientSecret(hints);
    console.log(`realtime secret ${JSON.stringify({ hasHints: hints !== null })}`);
    return Response.json({ secret: secret.value, expiresAt: secret.expires_at });
  } catch (error) {
    console.error(`realtime secret failed: ${error instanceof Error ? error.message : String(error)}`);
    await refundVoiceUse(actionContext, userId);
    return textResponse(502, VOICE_UNAVAILABLE_MESSAGE);
  }
});
