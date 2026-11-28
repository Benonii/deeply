import { convertToModelMessages, streamText } from 'ai';

import { internal } from '../_generated/api';
import { httpAction } from '../_generated/server';
import { currentUser } from '../auth';
import { CHAT_ID_HEADER, CHAT_MISSING_MESSAGE, CHAT_SIGNED_OUT_MESSAGE } from '../lib/chat';
import { CHAT_MESSAGE_TOO_LONG_MESSAGE, CHAT_UNAVAILABLE_MESSAGE, USER_MESSAGE_MAX_LENGTH } from '../lib/chat';
import { readMessageCapMessage } from '../lib/chat';
import { readSavableParts, readUserText } from '../lib/chats';
import { selectModel } from '../lib/model';
import { rateLimiter } from '../rateLimits';
import { fakeChatModel, isChatFake } from './fake';
import { CHAT_SYSTEM_PROMPT } from './prompt';
import { buildChatTools } from './tools';
import { chatRequestBody } from './validators';

import type { ActionCtx } from '../_generated/server';
import type { ChatTurn } from '../lib/types';

const MAX_OUTPUT_TOKENS = 700;

const BAD_REQUEST_MESSAGE = 'That message could not be read. Reload the page and try again.';

function textResponse(status: number, message: string): Response {
  return new Response(message, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });
}

function selectChatModel() {
  if (isChatFake()) return { model: fakeChatModel(), providerOptions: undefined };
  return selectModel('low');
}

async function readUserId(actionContext: ActionCtx): Promise<string | null> {
  try {
    const user = await currentUser(actionContext);
    return user ? String(user._id) : null;
  } catch {
    return null;
  }
}

async function readLimitProblem(actionContext: ActionCtx, userId: string): Promise<Response | null> {
  const mine = await rateLimiter.limit(actionContext, 'chatMessageDaily', { key: userId });
  if (!mine.ok) return textResponse(429, readMessageCapMessage(mine.retryAfter));
  const everyone = await rateLimiter.limit(actionContext, 'chatMessageGlobal');
  if (!everyone.ok) return textResponse(429, CHAT_UNAVAILABLE_MESSAGE);
  return null;
}

async function streamReply(actionContext: ActionCtx, userId: string, turn: ChatTurn): Promise<Response> {
  const { model, providerOptions } = selectChatModel();
  const result = streamText({
    model,
    providerOptions,
    system: CHAT_SYSTEM_PROMPT,
    messages: await convertToModelMessages(turn.messages),
    tools: buildChatTools({ actionContext, userId, chatId: turn.chatId }),
    maxOutputTokens: MAX_OUTPUT_TOKENS
  });
  return result.toUIMessageStreamResponse({
    headers: { [CHAT_ID_HEADER]: turn.chatId },
    originalMessages: turn.messages,
    onEnd: async ({ responseMessage }) => {
      const parts = readSavableParts(responseMessage.parts);
      await actionContext.runMutation(internal.chats.saveReply, { ownerId: userId, chatId: turn.chatId, parts });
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

  const limitProblem = await readLimitProblem(actionContext, userId);
  if (limitProblem) return limitProblem;

  const turn = await actionContext.runMutation(internal.chats.beginTurn, {
    ownerId: userId,
    chatId: body.data.chatId,
    text
  });
  if (!turn) return textResponse(404, CHAT_MISSING_MESSAGE);
  return streamReply(actionContext, userId, turn);
});
