import type { TranscriptionCourse, TranscriptionHints } from './types';

export const VOICE_MAX_SECONDS = 240;

export const VOICE_MAX_BYTES = 4_000_000;

export const TRANSCRIPTION_MODEL_ID = 'gpt-transcribe';

export const VOICE_SIGNED_OUT_MESSAGE = 'Sign in to use voice input.';

export const VOICE_EMPTY_MESSAGE = 'Nothing was recorded. Try again and speak after you tap the mic.';

export const VOICE_TOO_LARGE_MESSAGE = `That recording is too long to transcribe. Keep it under ${VOICE_MAX_SECONDS / 60} minutes.`;

export const VOICE_FORMAT_MESSAGE = 'This browser recorded audio in a format we cannot read.';

export const VOICE_UNAVAILABLE_MESSAGE = 'Voice input is unavailable right now. Try again in a minute.';

export const VOICE_SILENT_MESSAGE = 'No speech was heard. Try again closer to the mic.';

const MAX_KEYWORDS = 40;

const MAX_KEYWORD_LENGTH = 60;

const MAX_PROMPT_LENGTH = 900;

const ACCEPTED_AUDIO_TYPES = new Set(['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'audio/wav', 'video/webm']);

export function readVoiceCapMessage(waitText: string): string {
  return `That is all the voice input for today. It opens again in ${waitText}.`;
}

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
