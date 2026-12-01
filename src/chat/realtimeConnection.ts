import { pumpPcmAudio } from './realtimeAudio';

import type { RealtimeConnection, RealtimeConnectionHandlers } from '../types';

const REALTIME_CALLS_URL = 'https://api.openai.com/v1/realtime/calls';

const REALTIME_SOCKET_URL = 'wss://api.openai.com/v1/realtime';

const CONNECT_TIMEOUT_MILLISECONDS = 5000;

const EVENTS_CHANNEL_NAME = 'oai-events';

export const canStreamOverWebRTC = () => typeof RTCPeerConnection !== 'undefined';

export const canStreamOverWebSocket = () => typeof WebSocket !== 'undefined' && typeof AudioWorkletNode !== 'undefined';

function parseMessage(messageText: unknown): unknown {
  if (typeof messageText !== 'string') return null;
  try {
    return JSON.parse(messageText);
  } catch {
    return null;
  }
}

function waitUntilOpen(target: RTCDataChannel | WebSocket): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('realtime connection timed out')), CONNECT_TIMEOUT_MILLISECONDS);
    target.addEventListener('open', () => {
      clearTimeout(timer);
      resolve();
    });
    target.addEventListener('close', () => {
      clearTimeout(timer);
      reject(new Error('realtime connection closed while opening'));
    });
  });
}

async function exchangeOffer(peer: RTCPeerConnection, secret: string) {
  await peer.setLocalDescription(await peer.createOffer());
  const response = await fetch(REALTIME_CALLS_URL, {
    method: 'POST',
    body: peer.localDescription?.sdp,
    headers: { authorization: `Bearer ${secret}`, 'content-type': 'application/sdp' }
  });
  if (!response.ok) throw new Error(`realtime call refused with ${response.status}`);
  await peer.setRemoteDescription({ type: 'answer', sdp: await response.text() });
}

export async function connectOverWebRTC(
  stream: MediaStream,
  secret: string,
  { onMessage, onClose }: RealtimeConnectionHandlers
): Promise<RealtimeConnection> {
  const peer = new RTCPeerConnection();
  const close = () => peer.close();
  try {
    for (const track of stream.getAudioTracks()) peer.addTrack(track, stream);
    const channel = peer.createDataChannel(EVENTS_CHANNEL_NAME);
    await Promise.all([waitUntilOpen(channel), exchangeOffer(peer, secret)]);
    channel.addEventListener('message', (event) => onMessage(parseMessage(event.data)));
    channel.addEventListener('close', onClose);
    peer.addEventListener('connectionstatechange', () => {
      if (peer.connectionState === 'failed' || peer.connectionState === 'closed') onClose();
    });
    const send = (event: Record<string, unknown>) => {
      if (channel.readyState === 'open') channel.send(JSON.stringify(event));
    };
    return { send, close };
  } catch (error) {
    close();
    throw error;
  }
}

export async function connectOverWebSocket(
  stream: MediaStream,
  secret: string,
  { onMessage, onClose }: RealtimeConnectionHandlers
): Promise<RealtimeConnection> {
  const socket = new WebSocket(REALTIME_SOCKET_URL, ['realtime', `openai-insecure-api-key.${secret}`]);
  try {
    await waitUntilOpen(socket);
    const send = (event: Record<string, unknown>) => {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(event));
    };
    const stopPump = await pumpPcmAudio(stream, (audio) => send({ type: 'input_audio_buffer.append', audio }));
    socket.addEventListener('message', (event) => onMessage(parseMessage(event.data)));
    socket.addEventListener('close', () => {
      stopPump();
      onClose();
    });
    return {
      send,
      close: () => {
        stopPump();
        socket.close();
      }
    };
  } catch (error) {
    socket.close();
    throw error;
  }
}
