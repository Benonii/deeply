import { stepCountIs, streamText } from 'ai';

import { internal } from '../_generated/api';
import { httpAction } from '../_generated/server';
import { currentUser } from '../auth';
import { CHAT_ID_HEADER, CHAT_MISSING_MESSAGE, CHAT_SIGNED_OUT_MESSAGE } from '../lib/chat';
import { CHAT_MESSAGE_TOO_LONG_MESSAGE, CHAT_UNAVAILABLE_MESSAGE, USER_MESSAGE_MAX_LENGTH } from '../lib/chat';
import { readAskCapMessage, readMessageCapMessage } from '../lib/chat';
import { readQuoteFromMetadata, readSavableParts, readUserText } from '../lib/chats';
import { rateLimiter } from '../rateLimits';
import { buildChatContext } from './context';
import { respondWithExplainBackGrade } from './explainBackTurn';
import { buildChatInstructions, logChatContext, selectChatModel } from './model';
import { buildChatTools } from './tools';
import { chatRequestBody } from './validators';

import type { Id } from '../_generated/dataModel';
import type { ActionCtx } from '../_generated/server';
import type { PanePosition } from '../lib/types';

const MAX_OUTPUT_TOKENS = 2400;

const MAX_STEPS = 5;

const FALLBACK_DEVICE_ID = 'chat';

const BAD_REQUEST_MESSAGE = 'That message could not be read. Reload the page and try again.';

function textResponse(status: number, message: string): Response {
  return new Response(message, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });
}

async function readUserId(actionContext: ActionCtx): Promise<string | null> {
  try {
    const user = await currentUser(actionContext);
    return user ? String(user._id) : null;
  } catch {
    return null;
  }
}

async function readAskProblem(actionContext: ActionCtx, userId: string): Promise<Response | null> {
  const mine = await rateLimiter.limit(actionContext, 'askDaily', { key: userId });
  if (!mine.ok) return textResponse(429, readAskCapMessage(mine.retryAfter));
  const everyone = await rateLimiter.limit(actionContext, 'askGlobal');
  if (everyone.ok) return null;
  await rateLimiter.credit(actionContext, 'askDaily', { key: userId, count: 1 });
  return textResponse(429, CHAT_UNAVAILABLE_MESSAGE);
}

async function readLimitProblem(actionContext: ActionCtx, userId: string, isAsk: boolean): Promise<Response | null> {
  const askProblem = isAsk ? await readAskProblem(actionContext, userId) : null;
  if (askProblem) return askProblem;
  const mine = await rateLimiter.limit(actionContext, 'chatMessageDaily', { key: userId });
  const everyone = mine.ok ? await rateLimiter.limit(actionContext, 'chatMessageGlobal') : null;
  if (mine.ok && everyone?.ok) return null;
  if (isAsk) await rateLimiter.credit(actionContext, 'askDaily', { key: userId, count: 1 });
  return textResponse(429, mine.ok ? CHAT_UNAVAILABLE_MESSAGE : readMessageCapMessage(mine.retryAfter));
}

async function streamReply(
  actionContext: ActionCtx,
  userId: string,
  chatId: Id<'chats'>,
  pane: PanePosition | undefined
): Promise<Response> {
  const turnData = await actionContext.runQuery(internal.chat.turnData.read, { ownerId: userId, chatId, pane });
  if (!turnData) return textResponse(404, CHAT_MISSING_MESSAGE);
  const context = buildChatContext(turnData);
  logChatContext('chat context', chatId, context);
  const { model, providerOptions } = selectChatModel();
  const stream = streamText({
    model,
    providerOptions,
    instructions: buildChatInstructions(context),
    messages: context.messages,
    tools: buildChatTools({ actionContext, userId, chatId, course: turnData.course }),
    stopWhen: stepCountIs(MAX_STEPS),
    maxOutputTokens: MAX_OUTPUT_TOKENS
  });
  return stream.toUIMessageStreamResponse({
    headers: { [CHAT_ID_HEADER]: chatId },
    onEnd: async ({ responseMessage }) => {
      const parts = readSavableParts(responseMessage.parts);
      await actionContext.runMutation(internal.chats.saveReply, { ownerId: userId, chatId, parts });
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
  const text = readUserText(body.data.message.parts);
  if (!text) return textResponse(400, BAD_REQUEST_MESSAGE);
  if (text.length > USER_MESSAGE_MAX_LENGTH) return textResponse(413, CHAT_MESSAGE_TOO_LONG_MESSAGE);
  const quote = readQuoteFromMetadata(body.data.message.metadata);
  const explainBack = quote ? null : body.data.explainBack;

  const limitProblem = await readLimitProblem(actionContext, userId, quote !== null);
  if (limitProblem) return limitProblem;

  const turn = await actionContext.runMutation(internal.chats.beginTurn, {
    ownerId: userId,
    chatId: body.data.chatId,
    text,
    ...(quote ? { quote } : {})
  });
  if (!turn) return textResponse(404, CHAT_MISSING_MESSAGE);
  if (explainBack) {
    const deviceId = body.data.deviceId ?? FALLBACK_DEVICE_ID;
    return respondWithExplainBackGrade(actionContext, userId, { chatId: turn.chatId, ...explainBack, deviceId, text });
  }
  return streamReply(actionContext, userId, turn.chatId, body.data.pane ?? undefined);
});
