import { writeCodeFence } from './fencedCode';
import { readInlineTokens } from './inlineTokens';
import { buildWatchUrl } from './youtube';

import type { Block, CodeBlock } from './courseSchema';
import type { CalloutBlock, CheckBlock, CompareBlock } from './types';
import type { FlowBlock, InlineToken, KeyTerm } from './types';
import type { TitledStep } from './types';

export const CALLOUT_LABELS: Record<CalloutBlock['kind'], string> = {
  insight: 'Key insight',
  warn: 'Gotcha',
  deep: 'Under the hood',
  analogy: 'Mental model',
  rule: 'Rule of thumb'
};

const BLOCK_HEADING = '####';

const MARKDOWN_SPECIAL_CHARACTERS = /[\\`*_<[\]~&]/g;

function escapeMarkdownText(text: string): string {
  return text.replace(MARKDOWN_SPECIAL_CHARACTERS, (character) => `\\${character}`);
}

function writeInlineToken(token: InlineToken): string {
  switch (token.kind) {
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

export function writeInlineMarkdown(text: string): string {
  return readInlineTokens(text).map(writeInlineToken).join('').trim();
}

function joinListMarkdown(writtenEntries: string[], isOrdered: boolean): string {
  return writtenEntries.map((entry, index) => `${isOrdered ? `${index + 1}.` : '-'} ${entry}`).join('\n');
}

function writeListMarkdown(listEntries: string[], isOrdered = false): string {
  return joinListMarkdown(listEntries.map(writeInlineMarkdown), isOrdered);
}

function writeCalloutMarkdown(block: CalloutBlock): string {
  const label = block.title
    ? `${CALLOUT_LABELS[block.kind]}: ${writeInlineMarkdown(block.title)}.`
    : `${CALLOUT_LABELS[block.kind]}:`;
  return `**${label}** ${writeInlineMarkdown(block.text)}`;
}

export function writeKeyTermsMarkdown(terms: KeyTerm[]): string {
  return joinListMarkdown(
    terms.map((term) => `**${escapeMarkdownText(term.term)}**: ${writeInlineMarkdown(term.def)}`),
    false
  );
}

function writeTableRow(cells: string[]): string {
  const escapedCells = cells.map((cell) =>
    writeInlineMarkdown(cell)
      .replace(/\|/g, '\\|')
      .replace(/\s*\n\s*/g, ' ')
  );
  return `| ${escapedCells.join(' | ')} |`;
}

function writeCompareMarkdown(block: CompareBlock): string {
  const divider = `| ${block.head.map(() => '---').join(' | ')} |`;
  const table = [writeTableRow(block.head), divider, ...block.rows.map(writeTableRow)].join('\n');
  return block.caption ? `*${writeInlineMarkdown(block.caption)}*\n\n${table}` : table;
}

function writeStepsMarkdown(steps: TitledStep[]): string {
  return joinListMarkdown(
    steps.map((step) => `**${writeInlineMarkdown(step.title)}.** ${writeInlineMarkdown(step.text)}`),
    true
  );
}

function writeLongEnoughFence(language: string, code: string): string {
  const longestBacktickRun = Math.max(0, ...(code.match(/`+/g) ?? []).map((backtickRun) => backtickRun.length));
  const fence = '`'.repeat(Math.max(3, longestBacktickRun + 1));
  return writeCodeFence(language, code).replace(/^```/, fence).replace(/```$/, fence);
}

function writeCodeMarkdown(block: CodeBlock): string {
  return [
    ...(block.title ? [`**${writeInlineMarkdown(block.title)}**`] : []),
    writeLongEnoughFence(block.lang, block.code),
    ...(block.variants ?? []).map(
      (variant) => `The same sample in ${variant.lang}:\n\n${writeLongEnoughFence(variant.lang, variant.code)}`
    ),
    ...(block.expectedOutput ? [`Output:\n\n${writeLongEnoughFence('text', block.expectedOutput)}`] : []),
    ...(block.note ? [writeInlineMarkdown(block.note)] : []),
    ...(block.logic ? [writeStepsMarkdown(block.logic.steps)] : [])
  ].join('\n\n');
}

function writeFlowMarkdown(block: FlowBlock): string {
  return [
    `${BLOCK_HEADING} ${writeInlineMarkdown(block.title)}`,
    ...(block.caption ? [writeInlineMarkdown(block.caption)] : []),
    writeStepsMarkdown(block.steps)
  ].join('\n\n');
}

function writeCheckMarkdown(block: CheckBlock): string {
  return [
    `**Quiz.** ${writeInlineMarkdown(block.q)}`,
    writeListMarkdown(block.options, true),
    `Answer: option ${block.answer + 1}. ${writeInlineMarkdown(block.explain)}`
  ].join('\n\n');
}

export function writeBlockMarkdown(block: Block): string {
  switch (block.type) {
    case 'p':
      return writeInlineMarkdown(block.text);
    case 'h3':
      return `${BLOCK_HEADING} ${writeInlineMarkdown(block.text)}`;
    case 'list':
      return writeListMarkdown(block.items, block.ordered);
    case 'callout':
      return writeCalloutMarkdown(block);
    case 'keyterms':
      return writeKeyTermsMarkdown(block.terms);
    case 'compare':
      return writeCompareMarkdown(block);
    case 'code':
      return writeCodeMarkdown(block);
    case 'flow':
      return writeFlowMarkdown(block);
    case 'check':
      return writeCheckMarkdown(block);
    case 'video':
      return `**Video.** [${escapeMarkdownText(block.title)}](${buildWatchUrl(block.youtubeId)}) from ${escapeMarkdownText(block.channel)}.`;
    case 'article':
      return `**Reading.** [${escapeMarkdownText(block.title)}](${block.url}) on ${escapeMarkdownText(block.site)}, ${block.minutes} min.`;
    case 'explainback':
      return `**Explain it back.** ${writeInlineMarkdown(block.prompt)}`;
  }
}
