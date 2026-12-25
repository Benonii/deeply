import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { generateText, stepCountIs } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';

import { loadExamples } from '../checks/load/examples';
import { seedEditableCourse } from '../edits/courseEdits.fixture';
import { renderStoredMessage } from '../lib/chatHistory';
import { iteratorProtocolModule, writingGeneratorsModule } from '../lib/fixtures/pythonGeneratorsModules';
import { renderPaneLayer } from './contextLayers';
import { buildTools, callTool, openRunningOut } from './courseEditTools.fixture';
import { expectRefused, expectSaved, readStoredModule, reason } from './courseEditTools.fixture';
import { describeOutcomeForModel } from './courseEditTools';

import type { ModulePack } from '../lib/courseSchema';

const PANE_BUDGET = 32000;

const keep = (block: number) => ({ type: 'keep' as const, block });

const longText = (sentenceCount: number) => ({
  type: 'p' as const,
  text: 'The cursor holds the position and the list holds the items. '.repeat(sentenceCount).trim()
});

const longRewrite = { blocks: [keep(1), longText(26), longText(26), keep(2), keep(3)], reason };

const missingBlockRewrite = {
  blocks: [{ type: 'p' as const, text: 'An exhausted cursor stays exhausted.' }, keep(4)],
  reason
};

describe('a rewrite that runs over the word limit', () => {
  const refuseLongRewrite = async (openModule: ModulePack) => {
    const seeded = await seedEditableCourse([openModule, writingGeneratorsModule]);
    return expectRefused(await callTool(buildTools(seeded), 'rewrite_section', longRewrite));
  };

  it('says how long it is, the limit, how much to cut and that it can be split', async () => {
    const { notes } = await refuseLongRewrite(iteratorProtocolModule);
    assert.match(
      notes.join('\n'),
      /runs 721 words.* limit .*600; cut at least 121 words or split it into two sections/
    );
  });

  it('says the same when another section of the module was already too long', async () => {
    const { notes } = await refuseLongRewrite(loadExamples.failingTooLongSection);
    assert.match(
      notes.join('\n'),
      /runs 721 words.* limit .*600; cut at least 121 words or split it into two sections/
    );
    assert.doesNotMatch(notes.join('\n'), /Two calls, not one|two-calls/);
  });
});

describe('an edit that is too long for one section', () => {
  it('fits once the section is split and each part gets its own edit', async () => {
    const seeded = await seedEditableCourse();
    const tools = buildTools(seeded, { ...openRunningOut, sectionId: 'two-calls' });
    const wholeEdit = { blocks: [keep(1), longText(30), keep(2), longText(30), keep(3)], reason };
    expectRefused(await callTool(tools, 'rewrite_section', wholeEdit));
    const split = expectSaved(
      await callTool(tools, 'split_section', { moveBlocks: [2, 3], newTitle: 'The loop by hand', reason })
    );
    const answer = JSON.stringify(describeOutcomeForModel(split));
    assert.match(answer, /blocks of \\"Two calls, not one\\" now:\\nblock 1 \(p\)/);
    assert.match(answer, /blocks of \\"The loop by hand\\" now:\\nblock 1 \(code\)[^"]*\\nblock 2 \(callout\)/);
    const firstPart = { blocks: [keep(1), longText(30)], reason };
    const secondPart = { section: 'The loop by hand', blocks: [keep(1), longText(30), keep(2)], reason };
    expectSaved(await callTool(tools, 'rewrite_section', firstPart));
    expectSaved(await callTool(tools, 'rewrite_section', secondPart));
    const sections = readStoredModule(seeded, 'iterator-protocol').sections;
    assert.deepEqual(
      sections.map((section) => section.blocks.map((block) => block.type)),
      [
        ['p', 'p'],
        ['code', 'p', 'callout'],
        ['p', 'check', 'explainback']
      ]
    );
  });

  it('gets its tries back after a saved edit', async () => {
    const tools = buildTools(await seedEditableCourse(), { ...openRunningOut, sectionId: 'two-calls' });
    expectRefused(await callTool(tools, 'rewrite_section', missingBlockRewrite));
    expectSaved(await callTool(tools, 'split_section', { moveBlocks: [2, 3], newTitle: 'By hand', reason }));
    assert.equal(expectRefused(await callTool(tools, 'rewrite_section', missingBlockRewrite)).triesLeft, 1);
  });
});

describe('edits called together in one step', () => {
  it('run one after another, so none is refused because another one saved', async () => {
    const tools = buildTools(await seedEditableCourse(), { ...openRunningOut, sectionId: 'two-calls' });
    const outcomes = await Promise.all([
      callTool(tools, 'split_section', { moveBlocks: [2, 3], newTitle: 'By hand', reason }),
      callTool(tools, 'add_example', { afterBlock: 1, blocks: [{ type: 'p', text: 'A list is iterable.' }], reason }),
      callTool(tools, 'add_example', {
        afterBlock: 1,
        blocks: [{ type: 'p', text: 'A string is iterable too.' }],
        reason
      })
    ]);
    outcomes.forEach(expectSaved);
  });
});

describe('the block numbers an edit uses', () => {
  it('are in the open module the model reads', () => {
    const source = { title: 'Generators', tagline: '', summary: '', map: null, modules: [iteratorProtocolModule] };
    const pane = { moduleId: 'iterator-protocol', sectionId: 'running-out' };
    const { text } = renderPaneLayer(source, pane, PANE_BUDGET);
    assert.match(text, /open in the pane\)\nblock 1 \(p\):\nAn \[\[iterator\]\] has no length/);
    assert.match(text, /block 2 \(check\):\nQuiz: You call list\(walker\)/);
    assert.match(text, /block 3 \(explainback\):\nExplain back: /);
  });

  it('are listed when an edit names a block that is not there', async () => {
    const tools = buildTools(await seedEditableCourse());
    const { notes } = expectRefused(await callTool(tools, 'rewrite_section', missingBlockRewrite));
    assert.match(notes[0] ?? '', /no block 4 to keep[\s\S]*block 1 \(p\): [\s\S]*block 3 \(explainback\): /);
  });
});

describe('two failed tries in one reply', () => {
  it('end the tries and tell the model to say what blocked the edit', async () => {
    const tools = buildTools(await seedEditableCourse());
    const first = expectRefused(await callTool(tools, 'rewrite_section', longRewrite));
    assert.equal(first.triesLeft, 1);
    assert.match(first.message, /Change what the notes name or make a smaller edit\. Tries left: 1\./);
    const second = expectRefused(await callTool(tools, 'rewrite_section', missingBlockRewrite));
    assert.equal(second.triesLeft, 0);
    assert.match(second.message, /Tell the person in one or two plain sentences what blocked the edit/);
  });

  it('count an edit whose input breaks a field limit, and name the field', async () => {
    const tools = buildTools(await seedEditableCourse());
    const paragraph = { type: 'p', text: 'The cursor holds the position. '.repeat(120) };
    const model = new MockLanguageModelV4({
      doGenerate: async () => ({
        content: [
          {
            type: 'tool-call',
            toolCallId: crypto.randomUUID(),
            toolName: 'rewrite_section',
            input: JSON.stringify({ blocks: [paragraph], reason })
          }
        ],
        finishReason: { unified: 'tool-calls', raw: 'tool_calls' },
        usage: {
          inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
          outputTokens: { total: 0, text: 0, reasoning: 0 }
        },
        warnings: []
      })
    });
    const { steps } = await generateText({ model, tools, prompt: 'Explain it more.', stopWhen: stepCountIs(2) });
    const outcomes = steps.flatMap((step) => step.toolResults.map((toolResult) => toolResult.output));
    assert.match(JSON.stringify(outcomes), /"triesLeft":1.*"triesLeft":0/);
    assert.match(JSON.stringify(outcomes[0]), /blocks\.0\.text: .*3000 characters/);
  });

  it('leave every refusal note in the history the next reply reads', async () => {
    const tools = buildTools(await seedEditableCourse());
    const refused = expectRefused(await callTool(tools, 'rewrite_section', missingBlockRewrite));
    const parts = [{ type: 'tool-rewrite_section', input: missingBlockRewrite, output: refused }];
    const text = renderStoredMessage({ id: 'reply', role: 'assistant', parts, createdAt: 1 });
    assert.match(text, /rewrite_section .* was refused and saved nothing: The section has no block 4 to keep\./);
    assert.match(text, /block 3 \(explainback\): Explain back: A colleague says/);
  });
});
