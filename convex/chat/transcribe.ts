import { openai } from '@ai-sdk/openai';
import { generateId } from 'ai';

import { httpAction } from '../_generated/server';
import { CHAT_ID_HEADER } from '../lib/chat';
import { estimateAudioSeconds, readAudioMediaType, TRANSCRIPTION_MODEL_ID } from '../lib/voice';
import { VOICE_EMPTY_MESSAGE } from '../lib/voice';
import { VOICE_FORMAT_MESSAGE, VOICE_MAX_BYTES, VOICE_SIGNED_OUT_MESSAGE } from '../lib/voice';
import { VOICE_SILENT_MESSAGE, VOICE_TOO_LARGE_MESSAGE, VOICE_UNAVAILABLE_MESSAGE } from '../lib/voice';
import { readUserId, textResponse } from './endpoint';
import { recordUsage } from './meter';
import { readVoiceHints, readVoiceLimitProblem } from './voiceAccess';

import type { TranscriptionHints } from '../lib/types';

async function transcribeAudio(audio: Uint8Array, mediaType: string, hints: TranscriptionHints | null) {
  const transcription = await openai.transcription(TRANSCRIPTION_MODEL_ID).doGenerate({
    audio,
    mediaType,
    providerOptions: hints ? { openai: { prompt: hints.prompt, keywords: hints.keywords } } : {}
  });
  const seconds = transcription.durationInSeconds ?? estimateAudioSeconds(audio, mediaType);
  return { text: transcription.text.trim(), seconds, isEstimated: transcription.durationInSeconds === undefined };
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

  const limitProblem = await readVoiceLimitProblem(actionContext, userId);
  if (limitProblem) return limitProblem;

  try {
    const hints = await readVoiceHints(actionContext, userId, request.headers.get(CHAT_ID_HEADER));
    const { text, seconds, isEstimated } = await transcribeAudio(audio, mediaType, hints);
    const details = { mediaType, bytes: audio.byteLength, hasHints: hints !== null, seconds, isEstimated };
    console.log(`transcribe ${JSON.stringify(details)}`);
    await recordUsage(actionContext, {
      userId,
      kind: 'voice',
      ref: `voice:${generateId()}`,
      transcriptionSeconds: seconds
    });
    if (text.length === 0) return textResponse(422, VOICE_SILENT_MESSAGE);
    return Response.json({ text });
  } catch (error) {
    console.error(`transcribe failed: ${error instanceof Error ? error.message : String(error)}`);
    return textResponse(502, VOICE_UNAVAILABLE_MESSAGE);
  }
});
