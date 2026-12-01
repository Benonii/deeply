import { isTeachingBlock } from '../lib/quiz';
import { describeMissingSection, describeSectionOutline, findSection } from './editText';
import { describePreviousBlock, replaceSection, toCardBlock } from './editText';
import { findFirstChangedIndex } from './blockDiff';

import type { Block, Section } from '../lib/courseSchema';
import type { AddExampleInput, OpenModule, PackEditBuild, RewriteSectionInput } from './types';
import type { SectionBlockInput } from './types';

const FIXED_BLOCK_TYPES = new Set<Block['type']>(['check', 'explainback', 'video', 'article', 'flow']);

type ResolvedBlocks =
  | { kind: 'resolved'; blocks: Block[]; keptIndexes: Set<number> }
  | { kind: 'refused'; problem: string };

function refuseWithOutline(problem: string, section: Section): PackEditBuild {
  return {
    kind: 'refused',
    problem: `${problem}\nThe blocks of "${section.title}" now:\n${describeSectionOutline(section)}`
  };
}

function resolveSectionBlocks(section: Section, blocks: SectionBlockInput[]): ResolvedBlocks {
  const keptIndexes = new Set<number>();
  const resolved: Block[] = [];
  for (const block of blocks) {
    if (block.type !== 'keep') {
      resolved.push(block);
      continue;
    }
    const index = block.block - 1;
    const kept = section.blocks[index];
    if (!kept) return { kind: 'refused', problem: `The section has no block ${block.block} to keep.` };
    if (keptIndexes.has(index)) return { kind: 'refused', problem: `Block ${block.block} is kept twice.` };
    keptIndexes.add(index);
    resolved.push(kept);
  }
  return { kind: 'resolved', blocks: resolved, keptIndexes };
}

function listDroppedFixedBlocks(section: Section, keptIndexes: Set<number>): string[] {
  return section.blocks.flatMap((block, index) =>
    FIXED_BLOCK_TYPES.has(block.type) && !keptIndexes.has(index) ? [`block ${index + 1} (${block.type})`] : []
  );
}

export function rewriteSection(open: OpenModule, input: RewriteSectionInput): PackEditBuild {
  const section = findSection(open.pack, input.section, open.sectionId);
  if (!section) return { kind: 'refused', problem: describeMissingSection(open.pack, input.section) };
  const resolved = resolveSectionBlocks(section, input.blocks);
  if (resolved.kind === 'refused') return refuseWithOutline(resolved.problem, section);
  const dropped = listDroppedFixedBlocks(section, resolved.keptIndexes);
  if (dropped.length > 0)
    return refuseWithOutline(
      `A rewrite cannot remove quiz questions, explain-backs, videos, articles or diagrams. Keep ${dropped.join(', ')} with {"type":"keep","block":N}.`,
      section
    );
  const rewritten = { ...section, title: input.title ?? section.title, blocks: resolved.blocks };
  const before = section.blocks.map(toCardBlock);
  const after = rewritten.blocks.map(toCardBlock);
  return {
    kind: 'built',
    pack: replaceSection(open.pack, rewritten),
    change: {
      kind: 'section',
      where: `${open.pack.title} · ${rewritten.title}`,
      location: { moduleId: open.pack.id, sectionId: section.id, blockIndex: findFirstChangedIndex(before, after) },
      titleBefore: section.title,
      titleAfter: rewritten.title,
      before,
      after
    }
  };
}

function findDefaultInsertIndex(section: Section): number {
  const lastTeaching = [...section.blocks].reverse().findIndex(isTeachingBlock);
  return lastTeaching < 0 ? 0 : section.blocks.length - lastTeaching;
}

export function addExample(open: OpenModule, input: AddExampleInput): PackEditBuild {
  const section = findSection(open.pack, input.section, open.sectionId);
  if (!section) return { kind: 'refused', problem: describeMissingSection(open.pack, input.section) };
  const insertIndex = input.afterBlock ?? findDefaultInsertIndex(section);
  if (insertIndex > section.blocks.length)
    return refuseWithOutline(
      `The section has ${section.blocks.length} blocks, so there is no block ${insertIndex}.`,
      section
    );
  const blocks = [...section.blocks.slice(0, insertIndex), ...input.blocks, ...section.blocks.slice(insertIndex)];
  return {
    kind: 'built',
    pack: replaceSection(open.pack, { ...section, blocks }),
    change: {
      kind: 'example',
      where: `${open.pack.title} · ${section.title}`,
      location: { moduleId: open.pack.id, sectionId: section.id, blockIndex: insertIndex },
      sectionTitle: section.title,
      previousText: describePreviousBlock(section.blocks, insertIndex),
      blocks: input.blocks.map(toCardBlock)
    }
  };
}
