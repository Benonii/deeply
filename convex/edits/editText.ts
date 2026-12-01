import { shorten, stripMarks } from '../checks/moduleText';
import { renderBlock } from '../player/askContext';

import type { Block, ModulePack, Section } from '../lib/courseSchema';

const CHANGE_TEXT_LIMIT = 1600;

const OUTLINE_TEXT_LIMIT = 70;

function renderBlockForCard(block: Block): string {
  if (block.type === 'h3') return stripMarks(block.text);
  if (block.type !== 'code') return stripMarks(renderBlock(block));
  const printedOutput = block.expectedOutput ? `\nPrints:\n${block.expectedOutput}` : '';
  return `${block.code}${printedOutput}`;
}

export function renderBlocksForCard(blocks: Block[]): string {
  const text = blocks.map(renderBlockForCard).join('\n\n');
  return text.length <= CHANGE_TEXT_LIMIT ? text : `${text.slice(0, CHANGE_TEXT_LIMIT - 1)}…`;
}

export function describeBlock(block: Block, index: number): string {
  const text = shorten(stripMarks(renderBlock(block)), OUTLINE_TEXT_LIMIT);
  return `block ${index + 1} (${block.type}): ${text}`;
}

export function describeSections(pack: ModulePack): string {
  return pack.sections.map((section) => `"${section.id}" (${section.title})`).join(', ');
}

export function describeSectionOutline(section: Section): string {
  return section.blocks.map(describeBlock).join('\n');
}

export function findSection(pack: ModulePack, reference: string | undefined, openSectionId: string | null) {
  const wanted = (reference ?? openSectionId ?? '').trim().toLowerCase();
  if (wanted.length === 0) return null;
  return (
    pack.sections.find((section) => section.id.toLowerCase() === wanted) ??
    pack.sections.find((section) => section.title.toLowerCase() === wanted) ??
    null
  );
}

export function describeMissingSection(pack: ModulePack, reference: string | undefined): string {
  const named = reference ? `There is no section "${reference}" in this module.` : 'No section is open in the pane.';
  return `${named} Name one of its sections: ${describeSections(pack)}.`;
}

export function replaceSection(pack: ModulePack, section: Section): ModulePack {
  return {
    ...pack,
    sections: pack.sections.map((candidate) => (candidate.id === section.id ? section : candidate))
  };
}
