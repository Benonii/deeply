import { REPLY_CUT_OFF_MESSAGE } from '../../chat/replyProblem';

import type { LiveTurn, ShownMessage } from '../types';

export interface ReplyNotice {
  message: string;
  canRetry: boolean;
}

function readSavedReplies(savedMessages: ShownMessage[], questionIndex: number): ShownMessage[] {
  if (questionIndex === -1) return [];
  return savedMessages.slice(questionIndex + 1).filter((message) => message.role === 'assistant');
}

export function hasSavedTurn(savedMessages: ShownMessage[], turn: LiveTurn): boolean {
  if (turn.status === 'streaming') return false;
  const questionIndex = savedMessages.findIndex((message) => message.id === turn.question.id);
  const savedReplies = readSavedReplies(savedMessages, questionIndex);
  if (turn.status === 'finished' && turn.reply) return savedReplies.some((reply) => reply.id === turn.reply?.id);
  return savedReplies.length > 0;
}

export function listShownMessages(savedMessages: ShownMessage[], turn: LiveTurn | null): ShownMessage[] {
  if (!turn || hasSavedTurn(savedMessages, turn)) return savedMessages;
  const questionIndex = savedMessages.findIndex((message) => message.id === turn.question.id);
  const earlierMessages = questionIndex === -1 ? savedMessages : savedMessages.slice(0, questionIndex);
  const reply = turn.reply && turn.reply.parts.length > 0 ? [turn.reply] : [];
  return [...earlierMessages, turn.question, ...reply];
}

export function readReplyNotice(savedMessages: ShownMessage[], turn: LiveTurn | null): ReplyNotice | null {
  if (turn && !hasSavedTurn(savedMessages, turn))
    return turn.problem === null ? null : { message: turn.problem, canRetry: turn.canRetry };
  if (turn?.status === 'stopped') return null;
  const lastMessage = savedMessages.at(-1);
  if (lastMessage?.metadata?.isCutOff !== true) return null;
  return { message: REPLY_CUT_OFF_MESSAGE, canRetry: true };
}

export function findLastQuestion(messages: ShownMessage[]) {
  const questionIndex = messages.map((message) => message.role).lastIndexOf('user');
  const question = messages[questionIndex];
  return question ? { question, previousMessage: messages[questionIndex - 1] ?? null } : null;
}
