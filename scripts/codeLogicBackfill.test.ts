import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { checkCodeLogic, listCodeLogicFixNotes } from '../convex/checks/codeLogic/check.ts';
import { buildEnvelopePack, codeLogicExamples } from '../convex/checks/codeLogic/examples.ts';
import { repairPrompt } from '../convex/generate/prompts.ts';
import { buildBlockPack, buildLogicPrompt, listBlocksNeedingLogic } from './codeLogicBackfill.ts';
import { listPassingLogic, mergeBlockLogic, ONLY_BLOCK_PLACE, summarizeBackfill } from './codeLogicBackfill.ts';

import type { CodeBlock, ModulePack } from '../convex/lib/courseSchema.ts';
import type { BlockLogicResult } from './types.ts';

const SHORT_BLOCK: CodeBlock = { type: 'code', lang: 'python', code: 'print("hello")' };

const buildCourseModule = (): ModulePack => {
  const envelope = buildEnvelopePack(undefined);
  const [section] = envelope.sections;
  return {
    ...envelope,
    sections: [
      { id: 'intro', title: 'Intro', blocks: [{ type: 'p', text: 'Keys inside keys.' }, SHORT_BLOCK] },
      { ...section, blocks: [{ type: 'p', text: 'The whole flow.' }, ...section.blocks] }
    ]
  };
};

const buildResult = (overrides: Partial<BlockLogicResult>): BlockLogicResult => ({
  where: 'envelope/Envelope encryption',
  sectionIndex: 1,
  blockIndex: 1,
  lineCount: 61,
  hasPassed: true,
  attempts: 1,
  logic: codeLogicExamples.logic,
  problems: [],
  ...overrides
});

describe('picking the blocks that need logic', () => {
  it('finds long code blocks without logic and counts their longest language version', () => {
    const needing = listBlocksNeedingLogic(buildCourseModule());
    assert.deepEqual(
      needing.map(({ sectionIndex, blockIndex, lineCount, where }) => ({ sectionIndex, blockIndex, lineCount, where })),
      [
        {
          sectionIndex: 1,
          blockIndex: 1,
          lineCount: 61,
          where: 'envelope/Envelope encryption with a per-row data key and root key rotation'
        }
      ]
    );
  });

  it('skips short blocks and blocks that already have logic', () => {
    assert.deepEqual(listBlocksNeedingLogic(buildEnvelopePack(codeLogicExamples.logic)), []);
    const shortOnly = { ...buildCourseModule(), sections: [buildCourseModule().sections[0]] };
    assert.deepEqual(listBlocksNeedingLogic(shortOnly), []);
  });

  it('cuts a module down to the one block being written', () => {
    const blockPack = buildBlockPack(buildCourseModule(), { sectionIndex: 1, blockIndex: 1 });
    assert.equal(blockPack.sections.length, 1);
    assert.deepEqual(
      blockPack.sections[0].blocks.map((block) => block.type),
      ['code']
    );
    assert.deepEqual(listBlocksNeedingLogic(blockPack)[0].sectionIndex, ONLY_BLOCK_PLACE.sectionIndex);
  });
});

describe('merging logic into a pack', () => {
  it('adds logic to the named block only and keeps every other field', () => {
    const pack = { ...buildCourseModule(), extraField: 'kept' } as ModulePack;
    const merged = mergeBlockLogic(pack, [
      { place: { sectionIndex: 1, blockIndex: 1 }, logic: codeLogicExamples.logic },
      { place: { sectionIndex: 0, blockIndex: 0 }, logic: codeLogicExamples.logic }
    ]);
    const code = merged.sections[1].blocks[1];
    assert.equal(code.type === 'code' ? code.logic : undefined, codeLogicExamples.logic);
    assert.deepEqual(merged.sections[0], pack.sections[0]);
    assert.equal((merged as ModulePack & { extraField: string }).extraField, 'kept');
    const original = pack.sections[1].blocks[1];
    assert.equal(original.type === 'code' ? original.logic : 'not code', undefined);
  });

  it('never replaces logic a block already has', () => {
    const pack = buildEnvelopePack(codeLogicExamples.logic);
    const otherLogic = { ...codeLogicExamples.logic, goal: 'Something else.' };
    const merged = mergeBlockLogic(pack, [{ place: ONLY_BLOCK_PLACE, logic: otherLogic }]);
    assert.deepEqual(merged, pack);
  });

  it('writes back only the blocks that passed', () => {
    const blockResults = [buildResult({}), buildResult({ blockIndex: 2, hasPassed: false, problems: ['broken'] })];
    assert.deepEqual(listPassingLogic(blockResults), [
      { place: { sectionIndex: 1, blockIndex: 1 }, logic: codeLogicExamples.logic }
    ]);
  });
});

describe('the retry notes', () => {
  it('name the check and each problem, and pass into the repair prompt', () => {
    const logic = structuredClone(codeLogicExamples.logic);
    logic.steps[5].lines.python = [[49, 49]];
    const notes = listCodeLogicFixNotes(checkCodeLogic(buildEnvelopePack(logic)));
    assert.ok(notes.length > 0);
    assert.ok(notes.every((note) => note.startsWith('code-logic: envelope/')));
    assert.ok(notes.some((note) => note.includes('line 50 belongs to no step')));
    const prompt = repairPrompt(notes);
    for (const note of notes.slice(0, 25)) assert.ok(prompt.includes(note));
  });

  it('are empty when the logic passes', () => {
    assert.deepEqual(listCodeLogicFixNotes({ pass: true, problems: [], fixNote: '' }), []);
  });
});

describe('the model prompt and the summary', () => {
  it('shows every language version with line numbers and the languages to key by', () => {
    const [needing] = listBlocksNeedingLogic(buildCourseModule());
    const prompt = buildLogicPrompt(needing.block);
    assert.match(prompt, /Key every lines and check entry by these languages: python, typescript\./);
    assert.match(prompt, /=== python \(python\) ===\n 1\| import hashlib, hmac, secrets/);
    assert.match(prompt, /=== typescript \(typescript\) ===/);
    assert.match(prompt, /# Code logic/);
  });

  it('counts modules and blocks and lists each failure with its reasons', () => {
    const summary = summarizeBackfill([
      {
        courseId: 'course-1',
        moduleNumber: 2,
        moduleID: 'envelope',
        pack: buildCourseModule(),
        blocks: [buildResult({}), buildResult({ hasPassed: false, attempts: 4, problems: ['a', 'b'] })]
      }
    ]);
    assert.deepEqual(summary, [
      '1 modules, 2 blocks, 1 passed, 1 failed',
      'FAIL  course-1 module 2 envelope/Envelope encryption after 4 attempts: a; b'
    ]);
  });
});
