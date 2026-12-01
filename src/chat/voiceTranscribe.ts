import { CHAT_ID_HEADER } from '../../convex/lib/chat';
import { VOICE_TOO_LARGE_MESSAGE, VOICE_UNAVAILABLE_MESSAGE } from '../../convex/lib/voice';
import { transcriptResponseSchema } from '../lib/validators';
import { readAuthHeaders } from './transport';
import { VOICE_NETWORK_MESSAGE } from './voiceText';

const TRANSCRIBE_API_PATH = '/api/transcribe';

const PAYLOAD_TOO_LARGE_STATUS = 413;

async function readFailureMessage(response: Response): Promise<string> {
  if (response.status === PAYLOAD_TOO_LARGE_STATUS) return VOICE_TOO_LARGE_MESSAGE;
  const isPlainText = response.headers.get('content-type')?.startsWith('text/plain') ?? false;
  const message = isPlainText ? (await response.text().catch(() => '')).trim() : '';
  return message.length > 0 ? message : VOICE_UNAVAILABLE_MESSAGE;
}

async function postAudio(audio: Blob, chatId: string | undefined, signal: AbortSignal): Promise<Response> {
  const headers = {
    ...(await readAuthHeaders()),
    'content-type': audio.type,
    ...(chatId ? { [CHAT_ID_HEADER]: chatId } : {})
  };
  try {
    return await fetch(TRANSCRIBE_API_PATH, { method: 'POST', headers, body: audio, signal });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error(VOICE_NETWORK_MESSAGE);
  }
}

export async function requestTranscript(audio: Blob, chatId: string | undefined, signal: AbortSignal) {
  const response = await postAudio(audio, chatId, signal);
  if (!response.ok) throw new Error(await readFailureMessage(response));
  const parsed = transcriptResponseSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new Error(VOICE_UNAVAILABLE_MESSAGE);
  return parsed.data.text;
}
