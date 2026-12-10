import { z } from 'zod';

import { countLongestVersionLines, isMissingLogic } from '../convex/checks/codeLogic/check.ts';
import { codeLogicPrompt } from '../convex/checks/codeLogic/prompt.ts';
import { numberLines } from '../convex/generate/github.ts';
import { listCodeVersions } from '../convex/lib/codeVersions.ts';
import { CodeLogic } from '../convex/lib/courseSchema.ts';

import type { CodeBlock, ModulePack } from '../convex/lib/courseSchema.ts';
import type { BlockLogicResult, BlockNeedingLogic, BlockPlace, ModuleToBackfill } from './types.ts';
import type { ModuleBackfill, PlacedLogic } from './types.ts';

const LOGIC_SCHEMA = JSON.stringify(z.toJSONSchema(CodeLogic, { io: 'input', unrepresentable: 'any' }));

export const ONLY_BLOCK_PLACE: BlockPlace = { sectionIndex: 0, blockIndex: 0 };

export function listBlocksNeedingLogic(pack: ModulePack): BlockNeedingLogic[] {
  return pack.sections.flatMap((section, sectionIndex) =>
    section.blocks.flatMap((block, blockIndex) =>
      isMissingLogic(block)
        ? [
            {
              sectionIndex,
              blockIndex,
              where: `${section.id}/${block.title ?? `block ${blockIndex + 1}`}`,
              lineCount: countLongestVersionLines(block),
              block
            }
          ]
        : []
    )
  );
}

export const nameLogicFile = (stored: ModuleToBackfill, { sectionIndex, blockIndex }: BlockPlace): string =>
  `${stored.courseId}-module-${stored.moduleNumber}-${stored.pack.sections[sectionIndex].id}-block-${blockIndex + 1}`;

export function buildBlockPack(pack: ModulePack, { sectionIndex, blockIndex }: BlockPlace): ModulePack {
  const section = pack.sections[sectionIndex];
  return { ...pack, sections: [{ ...section, blocks: [section.blocks[blockIndex]] }] };
}

const isSamePlace = (left: BlockPlace, right: BlockPlace) =>
  left.sectionIndex === right.sectionIndex && left.blockIndex === right.blockIndex;

export function mergeBlockLogic(pack: ModulePack, placedLogic: PlacedLogic[]): ModulePack {
  return {
    ...pack,
    sections: pack.sections.map((section, sectionIndex) => ({
      ...section,
      blocks: section.blocks.map((block, blockIndex) => {
        const found = placedLogic.find(({ place }) => isSamePlace(place, { sectionIndex, blockIndex }));
        if (found === undefined || block.type !== 'code' || block.logic !== undefined) return block;
        return { ...block, logic: found.logic };
      })
    }))
  };
}

export function listPassingLogic(blockResults: BlockLogicResult[]): PlacedLogic[] {
  return blockResults.flatMap(({ hasPassed, logic, sectionIndex, blockIndex }) =>
    hasPassed && logic !== undefined ? [{ place: { sectionIndex, blockIndex }, logic }] : []
  );
}

const describeVersions = (block: CodeBlock): string =>
  listCodeVersions(block)
    .map((version) => `=== ${version.lang} (${version.runnable ?? 'not runnable'}) ===\n${numberLines(version.code)}`)
    .join('\n\n');

export function buildLogicPrompt(block: CodeBlock): string {
  const languages = listCodeVersions(block).map((version) => version.lang);
  return [
    `Write the logic field for this code sample${block.title === undefined ? '' : `, "${block.title}"`}.`,
    `Key every lines and check entry by these languages: ${languages.join(', ')}.`,
    '',
    codeLogicPrompt,
    '',
    'The sample, with line numbers:',
    '',
    describeVersions(block),
    '',
    'Return only the logic JSON, matching this JSON Schema:',
    LOGIC_SCHEMA
  ].join('\n');
}

export function summarizeBackfill(modules: ModuleBackfill[]): string[] {
  const blocks = modules.flatMap((backfill) =>
    backfill.blocks.map((block) => ({ ...block, moduleNumber: backfill.moduleNumber, courseId: backfill.courseId }))
  );
  const failed = blocks.filter((block) => !block.hasPassed);
  return [
    `${modules.length} modules, ${blocks.length} blocks, ${blocks.length - failed.length} passed, ${failed.length} failed`,
    ...failed.map(
      (block) =>
        `FAIL  ${block.courseId} module ${block.moduleNumber} ${block.where} after ${block.attempts} attempts: ${block.problems.join('; ')}`
    )
  ];
}
