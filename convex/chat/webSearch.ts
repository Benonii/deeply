import { anthropic } from '@ai-sdk/anthropic';
import { openai } from '@ai-sdk/openai';
import { tool } from 'ai';

import { readProvider } from '../lib/model';
import { isChatFake } from './fake';
import { FAKE_WEB_RESULTS } from './fakeReplies';
import { webSearchInput } from './validators';

const MAXIMUM_SEARCHES_PER_TURN = 5;

const fakeWebSearch = tool({
  description: 'Search the web. Returns pages with their titles, links and a short passage.',
  inputSchema: webSearchInput,
  execute: async ({ query }) => ({ query, pages: FAKE_WEB_RESULTS })
});

export function buildWebSearchTool() {
  if (isChatFake()) return fakeWebSearch;
  if (readProvider() === 'anthropic') return anthropic.tools.webSearch_20250305({ maxUses: MAXIMUM_SEARCHES_PER_TURN });
  return openai.tools.webSearch({ searchContextSize: 'medium' });
}
