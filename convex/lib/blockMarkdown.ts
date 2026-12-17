import { writeCodeFence } from './fencedCode';
import { readInlineTokens } from './inlineTokens';
import { buildWatchUrl } from './youtube';

import type { Block, CodeBlock } from './courseSchema';
import type { CalloutBlock, CheckBlock, CompareBlock } from './types';
import type { FlowBlock, InlineToken, KeyTerm } from './types';
import type { TermNames, TitledStep } from './types';

export const CALLOUT_LABELS: Record<CalloutBlock['kind'], string> = {
  insight: 'Key insight',
  warn: 'Gotcha',
  deep: 'Under the hood',
  analogy: 'Mental model',
  rule: 'Rule of thumb'
};

const BLOCK_HEADING = '####';

const NO_TERM_NAMES: TermNames = new Map();

const MARKDOWN_SPECIAL_CHARACTERS = /[\\`*_<[\]~&]/g;

function escapeMarkdownText(text: string): string {
  return text.replace(MARKDOWN_SPECIAL_CHARACTERS, (character) => `\\${character}`);
}

function writeInlineToken(token: InlineToken, termNames: TermNames): string {
  switch (token.kind) {
    case 'term':
      return escapeMarkdownText(token.text === token.termId ? (termNames.get(token.termId) ?? token.text) : token.text);
    case 'code':
      return `\`${token.text}\``;
    case 'bold':
      return `**${escapeMarkdownText(token.text)}**`;
    case 'emphasis':
      return `*${escapeMarkdownText(token.text)}*`;
    case 'link':
      return `[${escapeMarkdownText(token.text)}](${token.href})`;
    case 'citation':
      return '';
    default:
      return escapeMarkdownText(token.text);
  }
}

export function writeInlineMarkdown(text: string, termNames: TermNames = NO_TERM_NAMES): string {
  return readInlineTokens(text)
    .map((token) => writeInlineToken(token, termNames))
    .join('')
    .trim();
}

function joinListMarkdown(writtenEntries: string[], isOrdered: boolean): string {
  return writtenEntries.map((entry, index) => `${isOrdered ? `${index + 1}.` : '-'} ${entry}`).join('\n');
}

function writeListMarkdown(listEntries: string[], isOrdered: boolean | undefined, termNames: TermNames): string {
  return joinListMarkdown(
    listEntries.map((entry) => writeInlineMarkdown(entry, termNames)),
    isOrdered === true
  );
}

function writeCalloutMarkdown(block: CalloutBlock, termNames: TermNames): string {
  const label = block.title
    ? `${CALLOUT_LABELS[block.kind]}: ${writeInlineMarkdown(block.title, termNames)}.`
    : `${CALLOUT_LABELS[block.kind]}:`;
  return `**${label}** ${writeInlineMarkdown(block.text, termNames)}`;
}

export function writeKeyTermsMarkdown(terms: KeyTerm[], termNames: TermNames): string {
  return joinListMarkdown(
    terms.map((term) => `**${escapeMarkdownText(term.term)}**: ${writeInlineMarkdown(term.def, termNames)}`),
    false
  );
}

function writeTableRow(cells: string[], termNames: TermNames): string {
  const escapedCells = cells.map((cell) =>
    writeInlineMarkdown(cell, termNames)
      .replace(/\|/g, '\\|')
      .replace(/\s*\n\s*/g, ' ')
  );
  return `| ${escapedCells.join(' | ')} |`;
}

function writeCompareMarkdown(block: CompareBlock, termNames: TermNames): string {
  const divider = `| ${block.head.map(() => '---').join(' | ')} |`;
  const table = [
    writeTableRow(block.head, termNames),
    divider,
    ...block.rows.map((row) => writeTableRow(row, termNames))
  ].join('\n');
  return block.caption ? `*${writeInlineMarkdown(block.caption, termNames)}*\n\n${table}` : table;
}

function writeStepsMarkdown(steps: TitledStep[], termNames: TermNames): string {
  return joinListMarkdown(
    steps.map(
      (step) => `**${writeInlineMarkdown(step.title, termNames)}.** ${writeInlineMarkdown(step.text, termNames)}`
    ),
    true
  );
}

function writeLongEnoughFence(language: string, code: string): string {
  const longestBacktickRun = Math.max(0, ...(code.match(/`+/g) ?? []).map((backtickRun) => backtickRun.length));
  const fence = '`'.repeat(Math.max(3, longestBacktickRun + 1));
  return writeCodeFence(language, code).replace(/^```/, fence).replace(/```$/, fence);
}

function writeCodeMarkdown(block: CodeBlock, termNames: TermNames): string {
  return [
    ...(block.title ? [`**${writeInlineMarkdown(block.title, termNames)}**`] : []),
    writeLongEnoughFence(block.lang, block.code),
    ...(block.variants ?? []).map(
      (variant) => `The same sample in ${variant.lang}:\n\n${writeLongEnoughFence(variant.lang, variant.code)}`
    ),
    ...(block.expectedOutput ? [`Output:\n\n${writeLongEnoughFence('text', block.expectedOutput)}`] : []),
    ...(block.note ? [writeInlineMarkdown(block.note, termNames)] : []),
    ...(block.logic ? [writeStepsMarkdown(block.logic.steps, termNames)] : [])
  ].join('\n\n');
}

function writeFlowMarkdown(block: FlowBlock, termNames: TermNames): string {
  return [
    `${BLOCK_HEADING} ${writeInlineMarkdown(block.title, termNames)}`,
    ...(block.caption ? [writeInlineMarkdown(block.caption, termNames)] : []),
    writeStepsMarkdown(block.steps, termNames)
  ].join('\n\n');
}

function writeCheckMarkdown(block: CheckBlock, termNames: TermNames): string {
  return [
    `**Quiz.** ${writeInlineMarkdown(block.q, termNames)}`,
    writeListMarkdown(block.options, true, termNames),
    `Answer: option ${block.answer + 1}. ${writeInlineMarkdown(block.explain, termNames)}`
  ].join('\n\n');
}

export function writeBlockMarkdown(block: Block, termNames: TermNames = NO_TERM_NAMES): string {
  switch (block.type) {
    case 'p':
      return writeInlineMarkdown(block.text, termNames);
    case 'h3':
      return `${BLOCK_HEADING} ${writeInlineMarkdown(block.text, termNames)}`;
    case 'list':
      return writeListMarkdown(block.items, block.ordered, termNames);
    case 'callout':
      return writeCalloutMarkdown(block, termNames);
    case 'keyterms':
      return writeKeyTermsMarkdown(block.terms, termNames);
    case 'compare':
      return writeCompareMarkdown(block, termNames);
    case 'code':
      return writeCodeMarkdown(block, termNames);
    case 'flow':
      return writeFlowMarkdown(block, termNames);
    case 'check':
      return writeCheckMarkdown(block, termNames);
    case 'video':
      return `**Video.** [${escapeMarkdownText(block.title)}](${buildWatchUrl(block.youtubeId)}) from ${escapeMarkdownText(block.channel)}.`;
    case 'article':
      return `**Reading.** [${escapeMarkdownText(block.title)}](${block.url}) on ${escapeMarkdownText(block.site)}, ${block.minutes} min.`;
    case 'explainback':
      return `**Explain it back.** ${writeInlineMarkdown(block.prompt, termNames)}`;
  }
}
