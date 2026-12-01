import { useEffect, useRef, useState } from 'react';
import { useAui, useAuiEvent } from '@assistant-ui/react';

import { VOICE_SILENT_MESSAGE, VOICE_TOO_LARGE_MESSAGE } from '../../convex/lib/voice';
import { useActiveChatId } from './chatHooks';
import { canRecordVoice, startVoiceRecording } from './voiceRecorder';
import { requestTranscript } from './voiceTranscribe';
import { insertTranscript, readMicrophoneErrorMessage, VOICE_LIMIT_MESSAGE } from './voiceText';
import { VOICE_UNSUPPORTED_MESSAGE } from './voiceText';

import type { RefObject } from 'react';
import type { TextSelection, VoiceNote, VoicePhase, VoiceRecording } from '../types';

const ELAPSED_TICK_MILLISECONDS = 250;

const FINAL_TRANSCRIPT_MESSAGES = new Set([VOICE_SILENT_MESSAGE, VOICE_TOO_LARGE_MESSAGE]);

function readErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function readSelection(textarea: HTMLTextAreaElement | null, composerText: string): TextSelection {
  if (!textarea) return { text: composerText, start: composerText.length, end: composerText.length };
  return { text: textarea.value, start: textarea.selectionStart, end: textarea.selectionEnd };
}

export function useElapsedSeconds(startedAt: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), ELAPSED_TICK_MILLISECONDS);
    return () => clearInterval(timer);
  }, []);
  return Math.max(0, (now - startedAt) / 1000);
}

export function useVoiceDictation(inputReference: RefObject<HTMLTextAreaElement | null>) {
  const aui = useAui();
  const chatId = useActiveChatId();
  const [phase, setPhase] = useState<VoicePhase>('idle');
  const [note, setNote] = useState<VoiceNote | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const levelReference = useRef<HTMLSpanElement | null>(null);
  const recordingReference = useRef<VoiceRecording | null>(null);
  const failedAudioReference = useRef<Blob | null>(null);
  const abortReference = useRef<AbortController | null>(null);
  const isMountedReference = useRef(true);
  const sessionReference = useRef(0);

  useAuiEvent('composer.send', () => setNote(null));

  const placeTranscript = (transcript: string) => {
    const textarea = inputReference.current;
    const insertion = insertTranscript(readSelection(textarea, aui.composer.getState().text), transcript);
    aui.composer.setText(insertion.text);
    requestAnimationFrame(() => {
      textarea?.focus();
      textarea?.setSelectionRange(insertion.caret, insertion.caret);
    });
  };

  const transcribe = async (audio: Blob, noteAfter: VoiceNote | null) => {
    const controller = new AbortController();
    abortReference.current = controller;
    setPhase('transcribing');
    try {
      placeTranscript(await requestTranscript(audio, chatId, controller.signal));
      failedAudioReference.current = null;
      setNote(noteAfter);
    } catch (error) {
      if (controller.signal.aborted) return;
      const message = readErrorMessage(error);
      const canRetry = !FINAL_TRANSCRIPT_MESSAGES.has(message);
      failedAudioReference.current = canRetry ? audio : null;
      setNote({ kind: 'error', message, canRetry });
    } finally {
      if (abortReference.current === controller) abortReference.current = null;
      if (isMountedReference.current) setPhase('idle');
    }
  };

  const finish = async (noteAfter: VoiceNote | null) => {
    const recording = recordingReference.current;
    recordingReference.current = null;
    if (!recording) return;
    const session = sessionReference.current;
    setPhase('transcribing');
    const audio = await recording.stop();
    if (session !== sessionReference.current) return;
    await transcribe(audio, noteAfter);
  };

  const cancel = () => {
    sessionReference.current += 1;
    recordingReference.current?.cancel();
    recordingReference.current = null;
    abortReference.current?.abort();
    setPhase('idle');
  };

  const showLevel = (level: number) => levelReference.current?.style.setProperty('--voice-level', level.toFixed(3));

  const start = async () => {
    setNote(null);
    failedAudioReference.current = null;
    if (!canRecordVoice()) return setNote({ kind: 'error', message: VOICE_UNSUPPORTED_MESSAGE, canRetry: false });
    setPhase('starting');
    const limitNote: VoiceNote = { kind: 'limit', message: VOICE_LIMIT_MESSAGE, canRetry: false };
    try {
      const recording = await startVoiceRecording({ onLevel: showLevel, onLimitReached: () => finish(limitNote) });
      if (!isMountedReference.current) return recording.cancel();
      recordingReference.current = recording;
      setStartedAt(Date.now());
      setPhase('recording');
    } catch (error) {
      setNote({ kind: 'error', message: readMicrophoneErrorMessage(error), canRetry: false });
      setPhase('idle');
    }
  };

  const toggle = () => {
    if (phase === 'idle') return void start();
    if (phase === 'recording') void finish(null);
  };

  const retry = () => {
    const audio = failedAudioReference.current;
    if (!audio || phase !== 'idle') return;
    setNote(null);
    void transcribe(audio, null);
  };

  useEffect(() => {
    if (phase !== 'recording' && phase !== 'transcribing') return;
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
      recordingReference.current?.cancel();
      abortReference.current?.abort();
    };
  }, []);

  return { phase, note, startedAt, levelReference, toggle, cancel, retry };
}
