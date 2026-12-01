import { openai } from '@ai-sdk/openai';

import { internal } from '../_generated/api';
import { httpAction } from '../_generated/server';
import { CHAT_ID_HEADER, formatWait, readMessageCapMessage } from '../lib/chat';
import { buildTranscriptionHints, readAudioMediaType, readVoiceCapMessage } from '../lib/voice';
import { TRANSCRIPTION_MODEL_ID, VOICE_EMPTY_MESSAGE, VOICE_FORMAT_MESSAGE } from '../lib/voice';
import { VOICE_MAX_BYTES, VOICE_SIGNED_OUT_MESSAGE, VOICE_SILENT_MESSAGE } from '../lib/voice';
import { VOICE_TOO_LARGE_MESSAGE, VOICE_UNAVAILABLE_MESSAGE } from '../lib/voice';
import { rateLimiter } from '../rateLimits';
import { readUserId, textResponse } from './endpoint';

import type { ActionCtx } from '../_generated/server';
import type { TranscriptionHints } from '../lib/types';

async function readLimitProblem(actionContext: ActionCtx, userId: string): Promise<Response | null> {
  const allowance = await rateLimiter.check(actionContext, 'chatMessageDaily', { key: userId });
  if (!allowance.ok) return textResponse(429, readMessageCapMessage(allowance.retryAfter));
  const mine = await rateLimiter.limit(actionContext, 'transcribeDaily', { key: userId });
  if (!mine.ok) return textResponse(429, readVoiceCapMessage(formatWait(mine.retryAfter)));
  const everyone = await rateLimiter.limit(actionContext, 'transcribeGlobal');
  if (everyone.ok) return null;
  await rateLimiter.credit(actionContext, 'transcribeDaily', { key: userId, count: 1 });
  return textResponse(429, VOICE_UNAVAILABLE_MESSAGE);
}

async function readHints(actionContext: ActionCtx, userId: string, chatId: string | null) {
  if (!chatId) return null;
  const course = await actionContext.runQuery(internal.chat.transcribeHints.read, { ownerId: userId, chatId });
  return buildTranscriptionHints(course);
}

async function transcribeAudio(audio: Uint8Array, mediaType: string, hints: TranscriptionHints | null) {
  const transcription = await openai.transcription(TRANSCRIPTION_MODEL_ID).doGenerate({
    audio,
    mediaType,
    providerOptions: hints ? { openai: { prompt: hints.prompt, keywords: hints.keywords } } : {}
  });
  return transcription.text.trim();
}

export const handleTranscribeRequest = httpAction(async (actionContext, request) => {
  const userId = await readUserId(actionContext);
  if (!userId) return textResponse(401, VOICE_SIGNED_OUT_MESSAGE);
  const mediaType = readAudioMediaType(request.headers.get('content-type'));
  if (!mediaType) return textResponse(415, VOICE_FORMAT_MESSAGE);
  if (Number(request.headers.get('content-length') ?? 0) > VOICE_MAX_BYTES)
    return textResponse(413, VOICE_TOO_LARGE_MESSAGE);
  const audio = new Uint8Array(await request.arrayBuffer());
  if (audio.byteLength === 0) return textResponse(400, VOICE_EMPTY_MESSAGE);
  if (audio.byteLength > VOICE_MAX_BYTES) return textResponse(413, VOICE_TOO_LARGE_MESSAGE);

  const limitProblem = await readLimitProblem(actionContext, userId);
  if (limitProblem) return limitProblem;

  try {
    const hints = await readHints(actionContext, userId, request.headers.get(CHAT_ID_HEADER));
    const text = await transcribeAudio(audio, mediaType, hints);
    console.log(`transcribe ${JSON.stringify({ mediaType, bytes: audio.byteLength, hasHints: hints !== null })}`);
    if (text.length === 0) return textResponse(422, VOICE_SILENT_MESSAGE);
    return Response.json({ text });
  } catch (error) {
    console.error(`transcribe failed: ${error instanceof Error ? error.message : String(error)}`);
    await rateLimiter.credit(actionContext, 'transcribeDaily', { key: userId, count: 1 });
    return textResponse(502, VOICE_UNAVAILABLE_MESSAGE);
  }
});
