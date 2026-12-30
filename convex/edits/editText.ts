import { shorten, stripMarks } from '../checks/moduleText';
import { nameBlockPosition, renderBlock } from '../player/askContext';

import type { Block, ModulePack, Section } from '../lib/courseSchema';
import type { CardBlock, EditChange, PackEditBuild } from './types';

const CARD_TEXT_LIMIT = 4000;

const OUTLINE_TEXT_LIMIT = 70;

const PREVIOUS_TEXT_LIMIT = 90;

function renderBlockText(block: Block): string {
  if (block.type === 'h3') return stripMarks(block.text);
  if (block.type !== 'code') return stripMarks(renderBlock(block));
  const printedOutput = block.expectedOutput ? `\nPrints:\n${block.expectedOutput.replace(/\n$/, '')}` : '';
  return `${block.code}${printedOutput}`;
}

export function toCardBlock(block: Block): CardBlock {
  const text = renderBlockText(block);
  return { type: block.type, text: text.length <= CARD_TEXT_LIMIT ? text : `${text.slice(0, CARD_TEXT_LIMIT - 1)}…` };
}

export function describePreviousBlock(blocks: Block[], insertIndex: number): string | null {
  const previous = blocks[insertIndex - 1];
  return previous ? shorten(renderBlockText(previous), PREVIOUS_TEXT_LIMIT) : null;
}

function describeBlock(block: Block, index: number): string {
  const text = shorten(stripMarks(renderBlock(block)), OUTLINE_TEXT_LIMIT);
  return `${nameBlockPosition(block, index)}: ${text}`;
}

export function describeSections(pack: ModulePack): string {
  return pack.sections.map((section) => `"${section.id}" (${section.title})`).join(', ');
}

function describeSectionBlocks(section: Section): string {
  return `The blocks of "${section.title}" now:\n${section.blocks.map(describeBlock).join('\n')}`;
}

export function refuseWithOutline(problem: string, section: Section): PackEditBuild {
  return { kind: 'refused', problem: `${problem}\n${describeSectionBlocks(section)}` };
}

export function describeEditedSections(pack: ModulePack, change: EditChange): string {
  if (change.location.isInQuiz) return '';
  const editedIds = [change.location.sectionId, change.kind === 'split' ? change.oldSectionId : ''];
  return pack.sections
    .filter((section) => editedIds.includes(section.id))
    .map(describeSectionBlocks)
    .join('\n');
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
