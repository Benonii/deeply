import { openai } from '@ai-sdk/openai';
import { embedMany } from 'ai';

import { isChatFake } from '../chat/fake';

export const EMBEDDING_DIMENSIONS = 1536;

const EMBEDDING_MODEL_ID = 'text-embedding-3-small';

const EMBEDDING_BATCH_SIZE = 64;

function listFakeWords(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

function hashWord(word: string): number {
  let hash = 2166136261;
  for (const character of word) hash = Math.imul(hash ^ (character.codePointAt(0) ?? 0), 16777619);
  return Math.abs(hash) % EMBEDDING_DIMENSIONS;
}

export function buildFakeEmbedding(text: string): number[] {
  const vector = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
  for (const word of listFakeWords(text)) vector[hashWord(word)] += 1;
  const length = Math.hypot(...vector) || 1;
  return vector.map((wordCount) => wordCount / length);
}

export function canEmbed(): boolean {
  return isChatFake() || Boolean(process.env.OPENAI_API_KEY);
}

export async function embedTexts(texts: string[]): Promise<number[][] | null> {
  if (texts.length === 0) return [];
  if (isChatFake()) return texts.map(buildFakeEmbedding);
  if (!process.env.OPENAI_API_KEY) return null;
  const vectors: number[][] = [];
  for (let start = 0; start < texts.length; start += EMBEDDING_BATCH_SIZE) {
    const { embeddings } = await embedMany({
      model: openai.embedding(EMBEDDING_MODEL_ID),
      values: texts.slice(start, start + EMBEDDING_BATCH_SIZE),
      maxRetries: 2
    });
    vectors.push(...embeddings);
  }
  return vectors;
}

export async function embedQuery(query: string): Promise<number[] | null> {
  try {
    const vectors = await embedTexts([query]);
    return vectors?.[0] ?? null;
  } catch (error) {
    console.warn(`course search embedding failed: ${String(error)}`);
    return null;
  }
}
