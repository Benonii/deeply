import type { RealtimeClientSecretRequest, TranscriptionCourse, TranscriptionHints } from './types';

export const VOICE_MAX_SECONDS = 240;

export const VOICE_MAX_BYTES = 4_000_000;

export const TRANSCRIPTION_MODEL_ID = 'gpt-transcribe';

export const REALTIME_TRANSCRIPTION_MODEL_ID = 'gpt-live-transcribe';

export const REALTIME_SECRET_LIFETIME_SECONDS = 60;

export const VOICE_SIGNED_OUT_MESSAGE = 'Sign in to use voice input.';

export const VOICE_EMPTY_MESSAGE = 'Nothing was recorded. Try again and speak after you tap the mic.';

export const VOICE_TOO_LARGE_MESSAGE = `That recording is too long to transcribe. Keep it under ${VOICE_MAX_SECONDS / 60} minutes.`;

export const VOICE_FORMAT_MESSAGE = 'This browser recorded audio in a format we cannot read.';

export const VOICE_UNAVAILABLE_MESSAGE = 'Voice input is unavailable right now. Try again in a minute.';

export const VOICE_SILENT_MESSAGE = 'No speech was heard. Try again closer to the mic.';

export const RECORDED_BYTES_PER_SECOND = 4_000;

const WAV_HEADER_BYTES = 12;

const WAV_CHUNK_HEADER_BYTES = 8;

const WAV_BYTE_RATE_OFFSET = 8;

const MAX_KEYWORDS = 40;

const MAX_KEYWORD_LENGTH = 60;

const MAX_PROMPT_LENGTH = 900;

const ACCEPTED_AUDIO_TYPES = new Set(['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'audio/wav', 'video/webm']);

export function readAudioMediaType(contentType: string | null): string | null {
  const baseType = contentType?.split(';')[0]?.trim().toLowerCase() ?? '';
  if (!ACCEPTED_AUDIO_TYPES.has(baseType)) return null;
  return baseType === 'video/webm' ? 'audio/webm' : baseType;
}

function listKeywords(terms: string[]): string[] {
  const seen = new Set<string>();
  const keywords: string[] = [];
  for (const term of terms) {
    const trimmed = term.trim();
    const key = trimmed.toLowerCase();
    if (trimmed.length === 0 || trimmed.length > MAX_KEYWORD_LENGTH || seen.has(key)) continue;
    seen.add(key);
    keywords.push(trimmed);
  }
  return keywords.slice(0, MAX_KEYWORDS);
}

export function buildTranscriptionHints(course: TranscriptionCourse | null): TranscriptionHints | null {
  if (!course) return null;
  const keywords = listKeywords(course.terms);
  const termLine = keywords.length > 0 ? ` Terms: ${keywords.join(', ')}.` : '';
  const prompt = `A learner is dictating a question about the course "${course.title}".${termLine}`;
  return { prompt: prompt.slice(0, MAX_PROMPT_LENGTH), keywords };
}

export function buildRealtimeSecretRequest(hints: TranscriptionHints | null): RealtimeClientSecretRequest {
  const transcription = hints
    ? { model: REALTIME_TRANSCRIPTION_MODEL_ID, prompt: hints.prompt, keywords: hints.keywords }
    : { model: REALTIME_TRANSCRIPTION_MODEL_ID };
  return {
    expires_after: { anchor: 'created_at', seconds: REALTIME_SECRET_LIFETIME_SECONDS },
    session: {
      type: 'transcription',
      audio: { input: { noise_reduction: { type: 'far_field' }, turn_detection: null, transcription } }
    }
  };
}

function readChunkTag(view: DataView, offset: number): string {
  return String.fromCharCode(...[0, 1, 2, 3].map((index) => view.getUint8(offset + index)));
}

function readWavByteRate(view: DataView, chunkStart: number): number {
  return view.getUint32(chunkStart + WAV_CHUNK_HEADER_BYTES + WAV_BYTE_RATE_OFFSET, true);
}

function readWavSeconds(audio: Uint8Array): number | null {
  const view = new DataView(audio.buffer, audio.byteOffset, audio.byteLength);
  if (audio.byteLength < WAV_HEADER_BYTES || readChunkTag(view, 0) !== 'RIFF' || readChunkTag(view, 8) !== 'WAVE')
    return null;
  let byteRate = 0;
  for (let offset = WAV_HEADER_BYTES; offset + WAV_CHUNK_HEADER_BYTES <= audio.byteLength; ) {
    const size = view.getUint32(offset + 4, true);
    const tag = readChunkTag(view, offset);
    if (tag === 'fmt ' && offset + 20 <= audio.byteLength) byteRate = readWavByteRate(view, offset);
    if (tag === 'data' && byteRate > 0)
      return Math.min(size, audio.byteLength - offset - WAV_CHUNK_HEADER_BYTES) / byteRate;
    offset += WAV_CHUNK_HEADER_BYTES + size + (size % 2);
  }
  return null;
}

export function estimateAudioSeconds(audio: Uint8Array, mediaType: string): number {
  const wavSeconds = mediaType === 'audio/wav' ? readWavSeconds(audio) : null;
  return Math.min(VOICE_MAX_SECONDS, wavSeconds ?? audio.byteLength / RECORDED_BYTES_PER_SECOND);
}
