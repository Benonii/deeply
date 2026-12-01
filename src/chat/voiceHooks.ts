import { useEffect, useRef, useState } from 'react';
import { useAuiEvent } from '@assistant-ui/react';

import { VOICE_SILENT_MESSAGE, VOICE_TOO_LARGE_MESSAGE, VOICE_UNAVAILABLE_MESSAGE } from '../../convex/lib/voice';
import { useActiveChatId } from './chatHooks';
import { useLiveComposerText } from './liveTextHooks';
import { readFinishedParts } from './liveTranscript';
import { openLiveSession, requestRealtimeSecret } from './voiceLive';
import { canRecordVoice, closeMicrophone, openMicrophone, startVoiceRecording } from './voiceRecorder';
import { requestTranscript } from './voiceTranscribe';
import { readMicrophoneErrorMessage, VOICE_LIMIT_MESSAGE, VOICE_UNSUPPORTED_MESSAGE } from './voiceText';

import type { RefObject } from 'react';
import type { LiveSession, LiveTranscriptParts, VoiceNote, VoicePhase, VoiceRecording } from '../types';

const FINAL_TRANSCRIPT_MESSAGES = new Set([VOICE_SILENT_MESSAGE, VOICE_TOO_LARGE_MESSAGE]);

const NOTHING_HEARD: LiveTranscriptParts = { text: '', pendingLength: 0 };

const LIMIT_NOTE: VoiceNote = { kind: 'limit', message: VOICE_LIMIT_MESSAGE, canRetry: false };

function readErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function useVoiceDictation(inputReference: RefObject<HTMLTextAreaElement | null>) {
  const chatId = useActiveChatId();
  const liveText = useLiveComposerText(inputReference);
  const [phase, setPhase] = useState<VoicePhase>('idle');
  const phaseReference = useRef(phase);
  phaseReference.current = phase;
  const [note, setNote] = useState<VoiceNote | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const levelReference = useRef<HTMLSpanElement | null>(null);
  const recordingReference = useRef<VoiceRecording | null>(null);
  const liveSessionReference = useRef<LiveSession | null>(null);
  const finishedPartsReference = useRef<LiveTranscriptParts>(NOTHING_HEARD);
  const failedAudioReference = useRef<Blob | null>(null);
  const abortReference = useRef<AbortController | null>(null);
  const isMountedReference = useRef(true);
  const sessionReference = useRef(0);

  const isCurrent = (session: number) => isMountedReference.current && session === sessionReference.current;

  const stopEverything = () => {
    sessionReference.current += 1;
    liveSessionReference.current?.close();
    liveSessionReference.current = null;
    recordingReference.current?.cancel();
    recordingReference.current = null;
    abortReference.current?.abort();
  };

  useAuiEvent('composer.send', () => {
    setNote(null);
    if (phaseReference.current === 'idle') return;
    stopEverything();
    liveText.release();
    setPhase('idle');
  });

  const transcribe = async (audio: Blob, noteAfter: VoiceNote | null) => {
    const controller = new AbortController();
    abortReference.current = controller;
    setPhase('transcribing');
    try {
      liveText.settle(await requestTranscript(audio, chatId, controller.signal));
      failedAudioReference.current = null;
      setNote(noteAfter);
    } catch (error) {
      if (controller.signal.aborted) return;
      const message = readErrorMessage(error);
      const canRetry = !FINAL_TRANSCRIPT_MESSAGES.has(message);
      failedAudioReference.current = canRetry ? audio : null;
      liveText.discard(finishedPartsReference.current);
      setNote({ kind: 'error', message, canRetry });
    } finally {
      if (abortReference.current === controller) abortReference.current = null;
      if (isMountedReference.current) setPhase('idle');
    }
  };

  const settleLiveText = (text: string, noteAfter: VoiceNote | null) => {
    liveText.settle(text);
    const isSilent = text.trim().length === 0;
    setNote(isSilent ? { kind: 'error', message: VOICE_SILENT_MESSAGE, canRetry: false } : noteAfter);
    setPhase('idle');
  };

  const finish = async (noteAfter: VoiceNote | null) => {
    const recording = recordingReference.current;
    if (!recording) return;
    recordingReference.current = null;
    const liveSession = liveSessionReference.current;
    liveSessionReference.current = null;
    const session = ++sessionReference.current;
    setPhase('transcribing');
    const [finishedText, audio] = await Promise.all([liveSession?.finish() ?? null, recording.stop()]);
    if (!isCurrent(session)) return;
    if (finishedText !== null) return settleLiveText(finishedText, noteAfter);
    await transcribe(audio, noteAfter);
  };

  const showLevel = (level: number) => levelReference.current?.style.setProperty('--voice-level', level.toFixed(3));

  const showLiveTranscript = (session: number, parts: LiveTranscriptParts) => {
    if (!isCurrent(session)) return;
    finishedPartsReference.current = readFinishedParts(parts);
    liveText.show(parts);
  };

  const connectLive = async (session: number, stream: MediaStream) => {
    const secretResult = await requestRealtimeSecret(chatId);
    if (!isCurrent(session)) return;
    if (secretResult.kind === 'refused') {
      stopEverything();
      liveText.release();
      setNote({ kind: 'error', message: secretResult.message || VOICE_UNAVAILABLE_MESSAGE, canRetry: false });
      return setPhase('idle');
    }
    const liveSession =
      secretResult.kind === 'secret'
        ? await openLiveSession({
            stream,
            secret: secretResult.secret,
            onTranscript: (parts) => showLiveTranscript(session, parts),
            onFailure: () => {
              if (liveSessionReference.current === liveSession) liveSessionReference.current = null;
            }
          })
        : null;
    if (!isCurrent(session)) return liveSession?.close();
    liveSessionReference.current = liveSession;
    setPhase('recording');
  };

  const start = async () => {
    setNote(null);
    failedAudioReference.current = null;
    if (!canRecordVoice()) return setNote({ kind: 'error', message: VOICE_UNSUPPORTED_MESSAGE, canRetry: false });
    const session = ++sessionReference.current;
    setPhase('starting');
    try {
      const stream = await openMicrophone();
      if (!isCurrent(session)) return closeMicrophone(stream);
      recordingReference.current = startVoiceRecording(stream, {
        onLevel: showLevel,
        onLimitReached: () => finish(LIMIT_NOTE)
      });
      finishedPartsReference.current = NOTHING_HEARD;
      liveText.begin();
      setStartedAt(Date.now());
      setPhase('connecting');
      await connectLive(session, stream);
    } catch (error) {
      if (!isCurrent(session)) return;
      setNote({ kind: 'error', message: readMicrophoneErrorMessage(error), canRetry: false });
      setPhase('idle');
    }
  };

  const cancel = () => {
    stopEverything();
    liveText.discard(finishedPartsReference.current);
    setPhase('idle');
  };

  const toggle = () => {
    if (phase === 'idle') return void start();
    if (phase === 'recording') void finish(null);
  };

  const retry = () => {
    const audio = failedAudioReference.current;
    if (!audio || phase !== 'idle') return;
    setNote(null);
    liveText.begin();
    void transcribe(audio, null);
  };

  useEffect(() => {
    if (phase === 'idle' || phase === 'starting') return;
    const cancelOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      cancel();
    };
    window.addEventListener('keydown', cancelOnEscape);
    return () => window.removeEventListener('keydown', cancelOnEscape);
  });

  useEffect(() => {
    isMountedReference.current = true;
    return () => {
      isMountedReference.current = false;
      liveSessionReference.current?.close();
      recordingReference.current?.cancel();
      abortReference.current?.abort();
    };
  }, []);

  return { phase, note, startedAt, levelReference, pendingRange: liveText.pendingRange, toggle, cancel, retry };
}
