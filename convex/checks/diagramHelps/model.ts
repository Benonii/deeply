import { generateText } from 'ai';

import { findMissingAPIKey, readJudgeModelID, selectModel } from '../../lib/model';
import { diagramHelpsThresholds } from './thresholds';

import type { ModelReply } from '../types';

export async function askJudgeModel(prompt: string, requestedModelID?: string): Promise<ModelReply> {
  const missingKeyName = findMissingAPIKey();
  if (missingKeyName) throw new Error(`${missingKeyName} is not set on this deployment.`);
  const { model, providerOptions } = selectModel('low', readJudgeModelID(requestedModelID));
  const generated = await generateText({
    model,
    prompt,
    maxOutputTokens: diagramHelpsThresholds.maxOutputTokens,
    maxRetries: 2,
    providerOptions
  });
  return {
    text: generated.text,
    inputTokens: generated.usage.inputTokens ?? 0,
    outputTokens: generated.usage.outputTokens ?? 0
  };
}
