import { generateId, stepCountIs, streamText } from 'ai';

import { internal } from '../_generated/api';
import { httpAction } from '../_generated/server';
import { currentUser } from '../auth';
import { CHAT_ID_HEADER, CHAT_MISSING_MESSAGE, CHAT_SIGNED_OUT_MESSAGE } from '../lib/chat';
import { CHAT_UNAVAILABLE_MESSAGE, readTurnRateMessage } from '../lib/chat';
import { isCourseQuote } from '../lib/chatQuotes';
import { readSavableParts, readTurnInput } from '../lib/chats';
import { sumMeteredUsage } from '../lib/meteredUsage';
import { rateLimiter } from '../rateLimits';
import { respondWithExplainBackGrade } from './explainBackTurn';
import { loadChatContext } from './images';
import { admitTurn, recordModelUsage } from './meter';
import { buildChatPrompt, logChatContext, logChatUsage } from './model';
import { selectChatModel } from './model';
import { endInWords } from './lastStep';
import { buildChatTools } from './tools';
import { readCourseEditScope } from './courseEditTools';
import { chatRequestBody } from './validators';

import type { Id } from '../_generated/dataModel';
import type { ActionCtx } from '../_generated/server';
import type { MeteredUsage, ModelEffort, PanePosition } from '../lib/types';

const MAX_OUTPUT_TOKENS = 6000;

const MAX_STEPS = 8;

const REPLY_EFFORT: ModelEffort = 'medium';

const FALLBACK_DEVICE_ID = 'chat';

const BAD_REQUEST_MESSAGE = 'That message could not be read. Reload the page and try again.';

export function textResponse(status: number, message: string): Response {
  return new Response(message, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });
}

export async function readUserId(actionContext: ActionCtx): Promise<string | null> {
  try {
    const user = await currentUser(actionContext);
    return user ? String(user._id) : null;
  } catch {
    return null;
  }
}

async function readGlobalProblem(actionContext: ActionCtx, isAsk: boolean): Promise<Response | null> {
  const askLimit = isAsk ? await rateLimiter.limit(actionContext, 'askGlobal') : null;
  if (askLimit && !askLimit.ok) return textResponse(429, CHAT_UNAVAILABLE_MESSAGE);
  const everyone = await rateLimiter.limit(actionContext, 'chatMessageGlobal');
  return everyone.ok ? null : textResponse(429, CHAT_UNAVAILABLE_MESSAGE);
}

async function readLimitProblem(actionContext: ActionCtx, userId: string, isAsk: boolean): Promise<Response | null> {
  const admission = await admitTurn(actionContext, userId);
  if (admission.kind === 'spend') return textResponse(402, admission.message);
  if (admission.kind === 'rate') return textResponse(429, readTurnRateMessage(admission.retryAfterMs));
  return readGlobalProblem(actionContext, isAsk);
}

interface ReplyRequest {
  userId: string;
  chatId: Id<'chats'>;
  turnMessageId: Id<'chatMessages'> | null;
  isAsk: boolean;
  pane: PanePosition | undefined;
  abortSignal: AbortSignal;
}

async function recordTurnUsage(actionContext: ActionCtx, replyRequest: ReplyRequest, usage: MeteredUsage | null) {
  if (!usage) return;
  const { userId, chatId, turnMessageId, isAsk } = replyRequest;
  logChatUsage(chatId, usage);
  const kind = isAsk ? 'ask' : 'chat';
  await recordModelUsage(actionContext, { userId, kind, reference: `${kind}:${turnMessageId ?? generateId()}`, usage });
}

async function streamReply(actionContext: ActionCtx, replyRequest: ReplyRequest): Promise<Response> {
  const { userId, chatId, turnMessageId, pane, abortSignal } = replyRequest;
  const turnData = await actionContext.runQuery(internal.chat.turnData.read, { ownerId: userId, chatId, pane });
  if (!turnData) return textResponse(404, CHAT_MISSING_MESSAGE);
  const context = await loadChatContext(actionContext, turnData);
  const prompt = buildChatPrompt(context);
  logChatContext('chat context', chatId, context, prompt);
  const { model, providerOptions } = selectChatModel(REPLY_EFFORT, chatId);
  const stream = streamText({
    model,
    providerOptions,
    ...prompt,
    tools: buildChatTools({
      actionContext,
      userId,
      chatId,
      course: turnData.course,
      editScope: readCourseEditScope(turnData),
      pane: turnData.pane,
      learnerCourseId: turnData.learnerCourseId
    }),
    stopWhen: stepCountIs(MAX_STEPS),
    prepareStep: endInWords(MAX_STEPS),
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    abortSignal,
    onEnd: ({ totalUsage }) => recordTurnUsage(actionContext, replyRequest, totalUsage),
    onAbort: ({ steps }) =>
      recordTurnUsage(actionContext, replyRequest, sumMeteredUsage(steps.map((step) => step.usage)))
  });
  return stream.toUIMessageStreamResponse({
    headers: { [CHAT_ID_HEADER]: chatId },
    generateMessageId: generateId,
    sendSources: true,
    onEnd: async ({ responseMessage, outcome }) => {
      const parts = readSavableParts(responseMessage.parts);
      const isCutOff = outcome.status !== 'completed';
      const reply = { ownerId: userId, chatId, parts, clientMessageId: responseMessage.id, turnMessageId, isCutOff };
      await actionContext.runMutation(internal.chats.saveReply, reply);
      if (context.summaryUntil === null) return;
      await actionContext.scheduler.runAfter(0, internal.chat.memory.refresh, { chatId, until: context.summaryUntil });
    },
    onError: () => CHAT_UNAVAILABLE_MESSAGE
  });
}

export const handleChatRequest = httpAction(async (actionContext, request) => {
  const userId = await readUserId(actionContext);
  if (!userId) return textResponse(401, CHAT_SIGNED_OUT_MESSAGE);

  const body = chatRequestBody.safeParse(await request.json().catch(() => null));
  if (!body.success) return textResponse(400, BAD_REQUEST_MESSAGE);
  const input = readTurnInput(body.data.message.parts);
  if (input.kind === 'rejected') return textResponse(input.status, input.message);
  const { text, imageIds, quotes } = input;
  const explainBack = quotes.length > 0 ? null : body.data.explainBack;

  const isAsk = quotes.some(isCourseQuote);
  const limitProblem = await readLimitProblem(actionContext, userId, isAsk);
  if (limitProblem) return limitProblem;

  const turn = await actionContext.runMutation(internal.chats.beginTurn, {
    ownerId: userId,
    chatId: body.data.chatId,
    parentMessageId: body.data.parentMessageId,
    text,
    imageIds,
    clientMessageId: body.data.message.id,
    quotes
  });
  if (turn.kind === 'chat missing') return textResponse(404, CHAT_MISSING_MESSAGE);
  if (turn.kind === 'image rejected') return textResponse(400, turn.message);
  if (explainBack) {
    const deviceId = body.data.deviceId ?? FALLBACK_DEVICE_ID;
    const answer = { chatId: turn.chatId, ...explainBack, deviceId, text, imageIds };
    return respondWithExplainBackGrade(actionContext, userId, answer);
  }
  return streamReply(actionContext, {
    userId,
    chatId: turn.chatId,
    turnMessageId: turn.messageId,
    isAsk,
    pane: body.data.pane ?? undefined,
    abortSignal: request.signal
  });
});
