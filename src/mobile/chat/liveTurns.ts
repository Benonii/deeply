import { useSyncExternalStore } from 'react';
import { serverUrl } from '@farm.js/native';

import { buildChatRequestBody } from '../../chat/chatRequest';
import { REPLY_CUT_OFF_MESSAGE, readReplyProblem } from '../../chat/replyProblem';
import { deviceId } from '../../platform/browserLearner';
import { readFreshToken } from '../session';
import { applyReplyChunk } from './replyReducer';
import { openReplyStream } from './replyRequest';

import type { LiveTurn, ReplyChunk, ReplyStream, ShownMessage } from '../types';

const CHAT_API_PATH = '/api/chat';

const EMPTY_REPLY: ShownMessage = { id: 'live-reply', role: 'assistant', parts: [] };

const turns = new Map<string, LiveTurn>();

const streams = new Map<string, ReplyStream>();

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setTurn(chatId: string, turn: LiveTurn) {
  turns.set(chatId, turn);
  for (const listener of listeners) listener();
}

function changeRunningTurn(chatId: string, question: ShownMessage, change: (turn: LiveTurn) => LiveTurn) {
  const turn = turns.get(chatId);
  if (turn?.question === question && turn.status === 'streaming') setTurn(chatId, change(turn));
}

function applyChunk(turn: LiveTurn, chunk: ReplyChunk): LiveTurn {
  if (chunk.type === 'finish') return { ...turn, status: 'finished' };
  if (chunk.type === 'error') {
    const problem = readReplyProblem({ code: 'unknown', message: chunk.errorText });
    return { ...turn, status: 'failed', problem: problem.message, canRetry: true };
  }
  return { ...turn, reply: applyReplyChunk(turn.reply ?? EMPTY_REPLY, chunk) };
}

function failTurn(turn: LiveTurn, statusCode: number | null, message: string): LiveTurn {
  const problem = readReplyProblem({ statusCode, message });
  return { ...turn, status: 'failed', problem: problem.message, canRetry: problem.kind === 'cut off' };
}

async function streamReply(chatId: string, question: ShownMessage, previousMessage: ShownMessage | null) {
  const sentMessages = previousMessage ? [previousMessage, question] : [question];
  const body = buildChatRequestBody(chatId, sentMessages, deviceId());
  const token = await readFreshToken().catch(() => null);
  if (turns.get(chatId)?.question !== question || turns.get(chatId)?.status !== 'streaming') return;
  const stream = openReplyStream({
    address: serverUrl(CHAT_API_PATH),
    token,
    body,
    onChunks: (chunks) => changeRunningTurn(chatId, question, (turn) => chunks.reduce(applyChunk, turn)),
    onEnd: () => changeRunningTurn(chatId, question, (turn) => failTurn(turn, null, REPLY_CUT_OFF_MESSAGE)),
    onFailure: (statusCode, message) =>
      changeRunningTurn(chatId, question, (turn) => failTurn(turn, statusCode, message))
  });
  streams.set(chatId, stream);
}

export function startTurn(chatId: string, question: ShownMessage, previousMessage: ShownMessage | null) {
  const askedQuestion = { ...question };
  setTurn(chatId, {
    question: askedQuestion,
    previousMessage,
    reply: null,
    status: 'streaming',
    problem: null,
    canRetry: false
  });
  void streamReply(chatId, askedQuestion, previousMessage);
}

export function askQuestion(chatId: string, text: string, previousMessage: ShownMessage | null) {
  const question: ShownMessage = { id: `app-${Date.now().toString(36)}-${deviceId()}`, role: 'user', parts: [] };
  startTurn(chatId, { ...question, parts: [{ type: 'text', text }] }, previousMessage);
}

export function stopTurn(chatId: string) {
  const turn = turns.get(chatId);
  if (turn?.status !== 'streaming') return;
  setTurn(chatId, { ...turn, status: 'stopped' });
  streams.get(chatId)?.abort();
}

export function useLiveTurn(chatId: string): LiveTurn | null {
  return useSyncExternalStore(subscribe, () => turns.get(chatId) ?? null);
}
