import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { generateText, stepCountIs, tool } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { z } from 'zod';

import { endInWords } from './lastStep';

const usage = {
  inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 0, text: 0, reasoning: 0 }
};

describe('a reply that uses every step', () => {
  it('spends the last step on words, not on another tool call', async () => {
    const model = new MockLanguageModelV4({
      doGenerate: async ({ toolChoice }) =>
        toolChoice?.type === 'none'
          ? {
              content: [{ type: 'text', text: 'The section is too long.' }],
              finishReason: { unified: 'stop', raw: 'stop' },
              usage,
              warnings: []
            }
          : {
              content: [{ type: 'tool-call', toolCallId: crypto.randomUUID(), toolName: 'edit', input: '{}' }],
              finishReason: { unified: 'tool-calls', raw: 'tool_calls' },
              usage,
              warnings: []
            }
    });
    const edit = tool({ inputSchema: z.object({}), execute: async () => 'refused' });
    const { text, steps } = await generateText({
      model,
      tools: { edit },
      prompt: 'Explain it more.',
      stopWhen: stepCountIs(3),
      prepareStep: endInWords(3)
    });
    assert.equal(text, 'The section is too long.');
    assert.equal(steps.flatMap((step) => step.toolCalls).length, 2);
  });
});
