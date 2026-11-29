import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SYSTEM } from '../generate/prompts';
import { pythonGeneratorsMap } from '../lib/fixtures/pythonGeneratorsMap';
import { JARGON_RULE, PLAIN_PROSE_RULE } from '../lib/writingRules';
import { buildModuleBrief } from '../mcp/moduleBrief';
import { CHAT_SYSTEM_PROMPT } from './prompt';

describe('the chat system prompt', () => {
  it('carries the same prose and jargon rules as module writing', () => {
    const brief = buildModuleBrief({
      map: pythonGeneratorsMap,
      plan: pythonGeneratorsMap.modules[0],
      earlierModules: []
    });
    for (const rule of [PLAIN_PROSE_RULE, JARGON_RULE]) {
      assert.ok(CHAT_SYSTEM_PROMPT.includes(rule));
      assert.ok(brief.includes(rule));
    }
    assert.ok(SYSTEM.includes(PLAIN_PROSE_RULE));
  });

  it('teaches both marks: the glossary term and the inline definition', () => {
    assert.ok(CHAT_SYSTEM_PROMPT.includes('[[term-id|words as written]]'));
    assert.ok(CHAT_SYSTEM_PROMPT.includes('[[words as written::a short definition in common English]]'));
  });
});
