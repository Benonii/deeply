import { CHAT_ID_HEADER } from '../../convex/lib/chat';
import { realtimeSecretResponseSchema, realtimeServerEventSchema } from '../lib/validators';
import { applyRealtimeEvent, hasFailedSegments, hasPendingSegments, readTranscriptParts } from './liveTranscript';
import { canStreamOverWebRTC, canStreamOverWebSocket } from './realtimeConnection';
import { connectOverWebRTC, connectOverWebSocket } from './realtimeConnection';
import { readAuthHeaders } from './transport';

import type { LiveSession, LiveSessionOptions, LiveTranscriptSegment } from '../types';
import type { RealtimeConnection, RealtimeConnectionHandlers, RealtimeSecretResult } from '../types';

const REALTIME_SECRET_API_PATH = '/api/transcribe/live';

const REFUSED_STATUSES = new Set([401, 429]);

const FINISH_TIMEOUT_MILLISECONDS = 8000;

const EMPTY_COMMIT_ERROR_CODE = 'input_audio_buffer_commit_empty';

export async function requestRealtimeSecret(chatId: string | undefined): Promise<RealtimeSecretResult> {
  try {
    const headers = { ...(await readAuthHeaders()), ...(chatId ? { [CHAT_ID_HEADER]: chatId } : {}) };
    const response = await fetch(REALTIME_SECRET_API_PATH, { method: 'POST', headers });
    if (REFUSED_STATUSES.has(response.status)) return { kind: 'refused', message: (await response.text()).trim() };
    const parsed = realtimeSecretResponseSchema.safeParse(response.ok ? await response.json() : null);
    return parsed.success ? { kind: 'secret', secret: parsed.data.secret } : { kind: 'unavailable' };
  } catch {
    return { kind: 'unavailable' };
  }
}

let hasWebRTCFailed = false;

async function connect(stream: MediaStream, secret: string, handlers: RealtimeConnectionHandlers) {
  if (canStreamOverWebRTC() && !hasWebRTCFailed) {
    const connection = await connectOverWebRTC(stream, secret, handlers).catch(() => null);
    if (connection) return connection;
    hasWebRTCFailed = true;
  }
  if (!canStreamOverWebSocket()) return null;
  return connectOverWebSocket(stream, secret, handlers).catch(() => null);
}

export async function openLiveSession({ stream, secret, onTranscript, onFailure }: LiveSessionOptions) {
  let segments: LiveTranscriptSegment[] = [];
  let isOpen = true;
  let hasCommitted = false;
  let settleFinish: ((text: string | null) => void) | null = null;

  const readFinishedText = () => {
    if (hasFailedSegments(segments)) return null;
    return hasCommitted && !hasPendingSegments(segments) ? readTranscriptParts(segments).text : undefined;
  };

  const fail = () => {
    if (!isOpen) return;
    isOpen = false;
    settleFinish?.(null);
    onFailure();
  };

  const receive = (message: unknown) => {
    const parsed = realtimeServerEventSchema.safeParse(message);
    if (!parsed.success) return;
    const event = parsed.data;
    if (event.type === 'error') {
      if (event.error?.code === EMPTY_COMMIT_ERROR_CODE) hasCommitted = true;
    } else {
      if (event.type === 'input_audio_buffer.committed') hasCommitted = true;
      segments = applyRealtimeEvent(segments, event);
      onTranscript(readTranscriptParts(segments));
    }
    const finishedText = settleFinish ? readFinishedText() : undefined;
    if (finishedText !== undefined) settleFinish?.(finishedText);
  };

  const connection: RealtimeConnection | null = await connect(stream, secret, { onMessage: receive, onClose: fail });
  if (!connection) return null;

  const close = () => {
    isOpen = false;
    connection.close();
  };

  const finish = () =>
    new Promise<string | null>((resolve) => {
      if (!isOpen) return resolve(null);
      const timer = setTimeout(() => settleFinish?.(null), FINISH_TIMEOUT_MILLISECONDS);
      settleFinish = (text) => {
        settleFinish = null;
        clearTimeout(timer);
        close();
        resolve(text);
      };
      connection.send({ type: 'input_audio_buffer.commit' });
    });

  return { finish, close } satisfies LiveSession;
}
