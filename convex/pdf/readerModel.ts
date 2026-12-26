import { google } from '@ai-sdk/google';
import { generateText } from 'ai';

import { GenerationError } from '../generate/llm';
import { PDF_MEDIA_TYPE } from './limits';
import { READER_SYSTEM } from './readerPrompt';

const DEFAULT_READER_MODEL_ID = 'gemini-3.5-flash-lite';

const READER_KEY_NAME = 'GOOGLE_GENERATIVE_AI_API_KEY';

const MAX_OUTPUT_TOKENS = 60_000;

export async function transcribePDF(bytes: Uint8Array, prompt: string): Promise<string> {
  if (!process.env[READER_KEY_NAME]) throw new GenerationError(`${READER_KEY_NAME} is not set on this deployment.`);
  const { text, usage, finishReason } = await generateText({
    model: google(process.env.PDF_READER_MODEL ?? DEFAULT_READER_MODEL_ID),
    system: READER_SYSTEM,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'file', data: bytes, mediaType: PDF_MEDIA_TYPE },
          { type: 'text', text: prompt }
        ]
      }
    ],
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    maxRetries: 3,
    temperature: 0,
    providerOptions: { google: { thinkingConfig: { thinkingLevel: 'low' } } }
  });
  console.log('pdf reader usage', JSON.stringify({ ...usage, finishReason }));
  return text;
}
