import { streamText } from 'ai';
import { v } from 'convex/values';

import { internal } from '../_generated/api';
import { action, internalQuery } from '../_generated/server';
import { currentUser } from '../auth';
import { admitTurn, recordModelUsage } from '../chat/meter';
import { rateLimiter } from '../rateLimits';
import { buildAskContext } from './askContext';
import { readCourseSource } from './courseSource';
import { readPlayerModelID, selectAskModel } from './model';
import { ASK_SYSTEM } from './prompts';

import type { ActionCtx } from '../_generated/server';
import type { AskContext, AskResult, StreamAnswerRequest } from './types';

const MINIMUM_QUESTION_LENGTH = 3;
const MAXIMUM_QUESTION_LENGTH = 500;
const MAXIMUM_QUOTE_LENGTH = 1200;
const MAXIMUM_ANSWER_TOKENS = 700;
const FLUSH_MILLISECONDS = 220;

export const readContext = internalQuery({
  args: {
    courseId: v.string(),
    moduleId: v.string(),
    sectionId: v.string(),
    quote: v.string(),
    question: v.string(),
    userId: v.string()
  },
  handler: async (context, { userId, ...askInput }): Promise<AskContext | null> => {
    const source = await readCourseSource(context, askInput.courseId, userId);
    if (!source) return null;
    return buildAskContext({ source, ...askInput });
  }
});

class AskError extends Error {}

async function streamAnswer(actionContext: ActionCtx, { askId, userId, prompt }: StreamAnswerRequest): Promise<string> {
  const { model, providerOptions } = selectAskModel();
  const stream = streamText({
    model,
    system: ASK_SYSTEM,
    prompt,
    maxOutputTokens: MAXIMUM_ANSWER_TOKENS,
    maxRetries: 2,
    providerOptions
  });
  let answer = '';
  let flushedAt = 0;
  for await (const delta of stream.textStream) {
    answer += delta;
    if (Date.now() - flushedAt < FLUSH_MILLISECONDS) continue;
    flushedAt = Date.now();
    await actionContext.runMutation(internal.player.asks.update, { askId, answer, status: 'answering' });
  }
  const usage = await stream.totalUsage;
  await recordModelUsage(actionContext, {
    userId,
    kind: 'ask',
    reference: `ask:${askId}`,
    modelId: readPlayerModelID(),
    usage
  });
  if ((await stream.finishReason) === 'content-filter')
    throw new AskError('The model would not answer that. Try asking it another way.');
  const finished = answer.trim();
  if (finished.length === 0) throw new AskError('The model returned nothing. Ask again.');
  return finished;
}

export const submit = action({
  args: {
    courseId: v.string(),
    moduleId: v.string(),
    sectionId: v.string(),
    quote: v.string(),
    question: v.string()
  },
  handler: async (actionContext, input): Promise<AskResult> => {
    const question = input.question.trim();
    const quote = input.quote.trim();
    if (question.length < MINIMUM_QUESTION_LENGTH) return { status: 'invalid', message: 'Ask a longer question.' };
    if (question.length > MAXIMUM_QUESTION_LENGTH || quote.length > MAXIMUM_QUOTE_LENGTH)
      return { status: 'invalid', message: 'That is longer than Ask can take. Select less, or ask it shorter.' };
    if (quote.length === 0) return { status: 'invalid', message: 'Select the passage you are asking about.' };

    const user = await currentUser(actionContext);
    if (!user) return { status: 'auth' };

    const admission = await admitTurn(actionContext, user._id);
    if (admission.kind === 'spend') return { status: 'spend', message: admission.message };
    if (admission.kind === 'rate') return { status: 'rate', retryAfterMs: admission.retryAfterMs };
    const everyone = await rateLimiter.limit(actionContext, 'askGlobal');
    if (!everyone.ok) return { status: 'rate', retryAfterMs: everyone.retryAfter };

    const context = await actionContext.runQuery(internal.player.ask.readContext, {
      ...input,
      question,
      quote,
      userId: String(user._id)
    });
    if (!context) return { status: 'unsupported' };

    const askId = await actionContext.runMutation(internal.player.asks.start, {
      userId: user._id,
      courseId: input.courseId,
      moduleId: input.moduleId,
      sectionId: input.sectionId,
      quote,
      question,
      conceptIds: context.conceptIds
    });

    try {
      const answer = await streamAnswer(actionContext, { askId, userId: user._id, prompt: context.prompt });
      await actionContext.runMutation(internal.player.asks.update, { askId, answer, status: 'answered' });
      return { status: 'ok', askId };
    } catch (error) {
      console.error('ask failed', error instanceof Error ? error.message : String(error));
      const message = error instanceof AskError ? error.message : "Couldn't answer that just now. Ask again.";
      await actionContext.runMutation(internal.player.asks.update, {
        askId,
        answer: '',
        status: 'failed',
        error: message
      });
      return { status: 'error', message };
    }
  }
});
