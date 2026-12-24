import { slugifyTopic } from '../lib/slug';
import { describeMissingSection, findSection, refuseWithOutline, toCardBlock } from './editText';

import type { ModulePack, Section } from '../lib/courseSchema';
import type { OpenModule, PackEditBuild, SplitSectionInput } from './types';

function pickFreeSectionId(pack: ModulePack, title: string): string {
  const stem = slugifyTopic(title);
  const taken = new Set(pack.sections.map((section) => section.id));
  let sectionId = stem;
  for (let suffix = 2; taken.has(sectionId); suffix += 1) sectionId = `${stem}-${suffix}`;
  return sectionId;
}

function findSplitProblem(pack: ModulePack, section: Section, moved: Set<number>, newTitle: string): string | null {
  const hasTitle = pack.sections.some((candidate) => candidate.title.toLowerCase() === newTitle.toLowerCase());
  if (hasTitle) return `The module already has a section called "${newTitle}". Give the new one another title.`;
  const missing = [...moved].find((blockNumber) => blockNumber > section.blocks.length);
  if (missing !== undefined) return `The section has no block ${missing} to move.`;
  if (moved.size === section.blocks.length)
    return 'A split must leave at least one block in the old section. Move fewer blocks, or rewrite the section into more blocks first.';
  return null;
}

export function splitSection(open: OpenModule, input: SplitSectionInput): PackEditBuild {
  const section = findSection(open.pack, input.section, open.sectionId);
  if (!section) return { kind: 'refused', problem: describeMissingSection(open.pack, input.section) };
  const moved = new Set(input.moveBlocks);
  const problem = findSplitProblem(open.pack, section, moved, input.newTitle);
  if (problem) return refuseWithOutline(problem, section);
  const movedBlocks = section.blocks.filter((_, index) => moved.has(index + 1));
  const shortened = { ...section, blocks: section.blocks.filter((_, index) => !moved.has(index + 1)) };
  const added = {
    ...section,
    id: pickFreeSectionId(open.pack, input.newTitle),
    title: input.newTitle,
    blocks: movedBlocks
  };
  return {
    kind: 'built',
    pack: {
      ...open.pack,
      sections: open.pack.sections.flatMap((candidate) =>
        candidate.id === section.id ? [shortened, added] : [candidate]
      )
    },
    change: {
      kind: 'split',
      where: `${open.pack.title} · ${section.title}`,
      location: { moduleId: open.pack.id, sectionId: added.id, blockIndex: 0 },
      oldSectionId: section.id,
      oldTitle: section.title,
      newTitle: added.title,
      blocks: movedBlocks.map(toCardBlock)
    }
  };
}
