import { type ModelMessage, streamText } from 'ai';
import type { z } from 'zod';
import { findMissingAPIKey, selectModel } from '../lib/model';
import { listSchemaProblems } from '../lib/schemaProblems';
import { SYSTEM, repairPrompt } from './prompts';

import type { ModelEffort } from '../lib/types';

export class GenerationError extends Error {}

export function extractJson(text: string): unknown {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) throw new SyntaxError('No JSON object in response');
  return JSON.parse(cleaned.slice(start, end + 1));
}

export async function generateJson<S extends z.ZodTypeAny>(options: {
  prompt: string;
  schema: S;
  lint?: (parsedJson: z.infer<S>, isLastAttempt: boolean) => string[] | Promise<string[]>;
  attempts?: number;
  maxTokens?: number;
  effort?: ModelEffort;
}): Promise<{ parsedJson: z.infer<S>; usage: { input: number; outputTokens: number } }> {
  const missingKeyName = findMissingAPIKey();
  if (missingKeyName) throw new GenerationError(`${missingKeyName} is not set on this deployment.`);
  const { model, providerOptions } = selectModel(options.effort ?? 'high');
  const messages: ModelMessage[] = [{ role: 'user', content: options.prompt }];
  const usage = { input: 0, outputTokens: 0 };
  const lastAttempt = (options.attempts ?? 2) - 1;

  for (let attempt = 0; attempt <= lastAttempt; attempt++) {
    const stream = streamText({
      model,
      system: SYSTEM,
      messages,
      maxOutputTokens: options.maxTokens ?? 64000,
      maxRetries: 3,
      providerOptions
    });
    const [text, finishReason, totalUsage, response] = await Promise.all([
      stream.text,
      stream.finishReason,
      stream.totalUsage,
      stream.response
    ]);
    usage.input += totalUsage.inputTokens ?? 0;
    usage.outputTokens += totalUsage.outputTokens ?? 0;

    if (finishReason === 'content-filter') {
      throw new GenerationError('The model declined to write this course. Try rephrasing the topic.');
    }
    let errors: string[] = [];
    if (finishReason === 'length') errors = ['Output was cut off by the token limit; write it more compactly.'];
    else {
      try {
        const parsed = options.schema.safeParse(extractJson(text));
        if (parsed.success) {
          errors = options.lint ? await options.lint(parsed.data, attempt === lastAttempt) : [];
          if (!errors.length) return { parsedJson: parsed.data, usage };
        } else {
          errors = listSchemaProblems(parsed.error);
        }
      } catch (error) {
        errors = [`Invalid JSON: ${error instanceof Error ? error.message : String(error)}`];
      }
    }
    if (attempt === lastAttempt)
      throw new GenerationError(`Output failed validation: ${errors.slice(0, 5).join('; ')}`);
    messages.push(...response.messages);
    messages.push({ role: 'user', content: repairPrompt(errors) });
  }
  throw new GenerationError('unreachable');
}
