import { CHAT_UNAVAILABLE_MESSAGE } from '../../convex/lib/chat';

import type { ReplyErrorView, ReplyNoticeInput, ReplyProblem } from '../types';

export const REPLY_CUT_OFF_MESSAGE = 'The reply was cut off.';

const CUT_OFF: ReplyProblem = { kind: 'cut off', message: REPLY_CUT_OFF_MESSAGE };

function isServerRefusal(statusCode: unknown): boolean {
  return typeof statusCode === 'number' && statusCode >= 400 && statusCode < 500;
}

export function readReplyProblem(error: unknown): ReplyProblem {
  if (typeof error !== 'object' || error === null) return CUT_OFF;
  const { code, message, statusCode } = error as ReplyErrorView;
  if (typeof message !== 'string' || message.trim() === '') return CUT_OFF;
  if (isServerRefusal(statusCode)) return { kind: 'server', message };
  if (code === 'unknown' && message === CHAT_UNAVAILABLE_MESSAGE) return { kind: 'server', message };
  return CUT_OFF;
}

export function readReplyNotice({ status, custom }: ReplyNoticeInput): ReplyProblem | null {
  if (status?.type === 'running') return null;
  if (status?.type === 'incomplete' && status.reason === 'error') return readReplyProblem(status.error);
  return custom?.isCutOff === true ? CUT_OFF : null;
}
