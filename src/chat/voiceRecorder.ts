import { VOICE_MAX_BYTES, VOICE_MAX_SECONDS } from '../../convex/lib/voice';
import { pickRecordingMimeType } from './voiceText';

import type { VoiceRecording, VoiceRecordingOptions } from '../types';

const RECORDING_BITS_PER_SECOND = 32_000;

const CHUNK_MILLISECONDS = 1000;

const FALLBACK_MIME_TYPE = 'audio/webm';

const LEVEL_GAIN = 5;

const BYTE_LIMIT_SHARE = 0.95;

const LEVEL_FALLOFF = 0.82;

const MICROPHONE_CONSTRAINTS: MediaStreamConstraints = {
  audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
};

export function canRecordVoice(): boolean {
  return typeof MediaRecorder !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function';
}

function createRecorder(stream: MediaStream): MediaRecorder {
  const mimeType = pickRecordingMimeType((candidate) => MediaRecorder.isTypeSupported(candidate));
  const options = { audioBitsPerSecond: RECORDING_BITS_PER_SECOND, ...(mimeType ? { mimeType } : {}) };
  return new MediaRecorder(stream, options);
}

function readLevel(samples: Float32Array): number {
  let sumOfSquares = 0;
  for (const sample of samples) sumOfSquares += sample * sample;
  return Math.min(1, Math.sqrt(sumOfSquares / samples.length) * LEVEL_GAIN);
}

function watchLevel(stream: MediaStream, onLevel: (level: number) => void): () => void {
  if (typeof AudioContext === 'undefined') return () => {};
  const audioContext = new AudioContext();
  const analyser = audioContext.createAnalyser();
  analyser.fftSize = 512;
  audioContext.createMediaStreamSource(stream).connect(analyser);
  audioContext.resume().catch(() => {});
  const samples = new Float32Array(analyser.fftSize);
  let frame = 0;
  let shownLevel = 0;
  const measure = () => {
    analyser.getFloatTimeDomainData(samples);
    shownLevel = Math.max(readLevel(samples), shownLevel * LEVEL_FALLOFF);
    onLevel(shownLevel);
    frame = requestAnimationFrame(measure);
  };
  measure();
  return () => {
    cancelAnimationFrame(frame);
    audioContext.close().catch(() => {});
  };
}

function readRecordedType(recorder: MediaRecorder): string {
  return recorder.mimeType.length > 0 ? recorder.mimeType : FALLBACK_MIME_TYPE;
}

export function openMicrophone(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia(MICROPHONE_CONSTRAINTS);
}

export function closeMicrophone(stream: MediaStream) {
  for (const track of stream.getTracks()) track.stop();
}

export function startVoiceRecording(
  stream: MediaStream,
  { onLevel, onLimitReached }: VoiceRecordingOptions
): VoiceRecording {
  const recorder = createRecorder(stream);
  const chunks: Blob[] = [];
  let recordedBytes = 0;
  const stopWatchingLevel = watchLevel(stream, onLevel);
  const limitTimer = setTimeout(onLimitReached, VOICE_MAX_SECONDS * 1000);
  const release = () => {
    clearTimeout(limitTimer);
    stopWatchingLevel();
    closeMicrophone(stream);
  };
  recorder.ondataavailable = (event) => {
    if (event.data.size === 0) return;
    chunks.push(event.data);
    recordedBytes += event.data.size;
    if (recordedBytes >= VOICE_MAX_BYTES * BYTE_LIMIT_SHARE) onLimitReached();
  };
  recorder.start(CHUNK_MILLISECONDS);
  const collectAudio = () => new Blob(chunks, { type: readRecordedType(recorder) });
  const stop = () =>
    new Promise<Blob>((resolve) => {
      if (recorder.state === 'inactive') {
        release();
        return resolve(collectAudio());
      }
      recorder.onstop = () => {
        release();
        resolve(collectAudio());
      };
      recorder.stop();
    });
  const cancel = () => {
    recorder.ondataavailable = null;
    recorder.onstop = null;
    if (recorder.state !== 'inactive') recorder.stop();
    release();
  };
  return { stop, cancel };
}
