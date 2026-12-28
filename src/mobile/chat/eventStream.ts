import type { ReplyChunk } from '../types';

const EVENT_BREAK = '\n\n';

const DATA_PREFIX = 'data:';

const STREAM_END = '[DONE]';

function readChunk(event: string): ReplyChunk | null {
  const payload = event
    .split('\n')
    .filter((line) => line.startsWith(DATA_PREFIX))
    .map((line) => line.slice(DATA_PREFIX.length).trim())
    .join('\n');
  if (payload === '' || payload === STREAM_END) return null;
  try {
    return JSON.parse(payload) as ReplyChunk;
  } catch {
    return null;
  }
}

export function readReplyChunks(streamText: string, readFrom: number): { chunks: ReplyChunk[]; readTo: number } {
  const lastBreak = streamText.lastIndexOf(EVENT_BREAK);
  if (lastBreak < readFrom) return { chunks: [], readTo: readFrom };
  const chunks = streamText
    .slice(readFrom, lastBreak)
    .split(EVENT_BREAK)
    .map(readChunk)
    .filter((chunk) => chunk !== null);
  return { chunks, readTo: lastBreak + EVENT_BREAK.length };
}
