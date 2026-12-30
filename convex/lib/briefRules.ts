import { describeQuizLength } from './quizList';

import type { ConceptMap } from './conceptMapSchema';
import type { ModulePack } from './courseSchema';

export const BRIEF_SECTION_RANGE = { fewest: 2, most: 4 };
export const BRIEF_MINUTE_RANGE = { fewest: 3, most: 8 };

export const BRIEF_MAP_RULE =
  'This request is a brief: a single-page course that answers one question. The concept map has exactly one module, and that module teaches one to three concepts. Mark everything else the reader needs as assumed.';

export const BRIEF_MODULE_RULES = [
  '## Brief size',
  'This module is a brief: one short page that answers one question, the way a module would teach it. Every rule above still holds. These limits come on top:',
  `- ${BRIEF_SECTION_RANGE.fewest} to ${BRIEF_SECTION_RANGE.most} sections and ${BRIEF_MINUTE_RANGE.fewest} to ${BRIEF_MINUTE_RANGE.most} minutes.`,
  '- The first section opens with the answer in one to three plain sentences, followed by an insight callout holding the one idea to remember. The first sentence is the answer itself, never what the reader will learn.',
  '- Add a flow block when the idea has parts or steps, with 4 to 6 steps. Leave it out when it has none.',
  '- Add a compare block when the question weighs options.',
  '- Exactly one warn callout, with the most common mistake or gotcha.',
  `- Exactly one check block, right after the content it tests, and ${describeQuizLength('brief')} in the quiz list. No explainback block.`,
  '- Find one video for the main concept with find_videos and score_videos, and paste the block it returns into the section that teaches that concept. Add one article only when it adds something the video does not.',
  '- No code samples unless the question is about code.',
  ''
].join('\n');

export const BRIEF_MATERIAL_RULE = [
  '## The person’s material',
  'The person sent their own material, transcribed below. It is the only source for this brief: teach what it says, in plain words, and add nothing from elsewhere except the video and article. In submit_research send it as one source with tier 2, the title "Your notes", the url given here, and one claim per fact you will teach, quoting the material word for word. Where a value is unreadable or two pages disagree, say so in the brief instead of guessing.'
].join('\n');

const countBlocks = (pack: ModulePack, matches: (block: ModulePack['sections'][number]['blocks'][number]) => boolean) =>
  pack.sections.reduce((total, section) => total + section.blocks.filter(matches).length, 0);

export function lintBriefMap(map: ConceptMap): string[] {
  if (map.modules.length === 1) return [];
  return [`a brief has exactly one module, this map has ${map.modules.length}`];
}

export function lintBriefPack(pack: ModulePack): string[] {
  const problems: string[] = [];
  const sectionCount = pack.sections.length;
  if (sectionCount < BRIEF_SECTION_RANGE.fewest || sectionCount > BRIEF_SECTION_RANGE.most)
    problems.push(
      `a brief has ${BRIEF_SECTION_RANGE.fewest} to ${BRIEF_SECTION_RANGE.most} sections, this one has ${sectionCount}`
    );
  if (pack.minutes < BRIEF_MINUTE_RANGE.fewest || pack.minutes > BRIEF_MINUTE_RANGE.most)
    problems.push(
      `a brief takes ${BRIEF_MINUTE_RANGE.fewest} to ${BRIEF_MINUTE_RANGE.most} minutes, this one says ${pack.minutes}`
    );
  const firstBlocks = pack.sections[0]?.blocks ?? [];
  const opensWithAnswer = firstBlocks[0]?.type === 'p';
  const hasInsightUpFront = firstBlocks
    .slice(0, 3)
    .some((block) => block.type === 'callout' && block.kind === 'insight');
  if (!opensWithAnswer || !hasInsightUpFront)
    problems.push('the first section opens with the answer as a paragraph, followed by an insight callout');
  const checkCount = countBlocks(pack, (block) => block.type === 'check');
  if (checkCount !== 1) problems.push(`a brief has exactly one check block, this one has ${checkCount}`);
  const warnCount = countBlocks(pack, (block) => block.type === 'callout' && block.kind === 'warn');
  if (warnCount !== 1) problems.push(`a brief has exactly one warn callout, this one has ${warnCount}`);
  if (countBlocks(pack, (block) => block.type === 'explainback') > 0) problems.push('a brief has no explainback block');
  return problems;
}
