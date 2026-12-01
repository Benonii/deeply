import { stripMarks } from '../checks/moduleText';
import { findMentions, listTermForms, readPlainText } from '../checks/termText';
import { KEBAB_ID } from '../lib/conceptMapSchema';
import { replaceSection } from './editText';

import type { TermMention } from '../checks/types';
import type { Block, GlossaryTerm, ModulePack } from '../lib/courseSchema';
import type { AddTermInput, MarkedBlock, MarkedPack, MarkedText, PackEditBuild } from './types';
import type { TermFirstUse } from './types';

const SNIPPET_CONTEXT_LIMIT = 110;

export function toTermId(term: string): string {
  return term
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function findFirstMention(text: string, forms: string[]): TermMention | null {
  const plain = readPlainText(text);
  const mentions = forms.flatMap((form) => findMentions(plain, form));
  if (mentions.length === 0) return null;
  return mentions.reduce((earliest, mention) => (mention.start < earliest.start ? mention : earliest));
}

function markText(text: string, termId: string, forms: string[]): MarkedText | null {
  const mention = findFirstMention(text, forms);
  if (!mention) return null;
  const shown = text.slice(mention.start, mention.end);
  return {
    text: `${text.slice(0, mention.start)}[[${termId}|${shown}]]${text.slice(mention.end)}`,
    textBefore: text.slice(0, mention.start),
    termText: shown,
    textAfter: text.slice(mention.end)
  };
}

function markBlock(block: Block, termId: string, forms: string[]): MarkedBlock | null {
  if (block.type === 'p' || block.type === 'callout') {
    const marked = markText(block.text, termId, forms);
    return marked ? { block: { ...block, text: marked.text }, marked } : null;
  }
  if (block.type !== 'list') return null;
  for (const [index, listEntry] of block.items.entries()) {
    const marked = markText(listEntry, termId, forms);
    if (!marked) continue;
    const markedEntries = block.items.map((candidate, itemIndex) => (itemIndex === index ? marked.text : candidate));
    return { block: { ...block, items: markedEntries }, marked };
  }
  return null;
}

function markFirstUse(pack: ModulePack, termId: string, forms: string[]): MarkedPack | null {
  for (const section of pack.sections)
    for (const [index, block] of section.blocks.entries()) {
      const marked = markBlock(block, termId, forms);
      if (!marked) continue;
      const blocks = section.blocks.map((candidate, blockIndex) => (blockIndex === index ? marked.block : candidate));
      return { pack: replaceSection(pack, { ...section, blocks }), section, blockIndex: index, marked: marked.marked };
    }
  return null;
}

function keepStart(text: string): string {
  const flat = stripMarks(text).replace(/\s+/g, ' ');
  return flat.length <= SNIPPET_CONTEXT_LIMIT ? flat : `${flat.slice(0, SNIPPET_CONTEXT_LIMIT - 1).trimEnd()}…`;
}

function keepEnd(text: string): string {
  const flat = stripMarks(text).replace(/\s+/g, ' ');
  return flat.length <= SNIPPET_CONTEXT_LIMIT ? flat : `…${flat.slice(-(SNIPPET_CONTEXT_LIMIT - 1)).trimStart()}`;
}

function describeFirstUse(marked: MarkedPack): TermFirstUse {
  return {
    sectionTitle: marked.section.title,
    textBefore: keepEnd(marked.marked.textBefore),
    termText: marked.marked.termText,
    textAfter: keepStart(marked.marked.textAfter)
  };
}

function findGlossaryClash(modules: ModulePack[], termId: string, term: string): GlossaryTerm | null {
  const lowerTerm = term.toLowerCase();
  const glossary = modules.flatMap((pack) => pack.glossary ?? []);
  return glossary.find((entry) => entry.id === termId || entry.term.toLowerCase() === lowerTerm) ?? null;
}

export function addTerm(modules: ModulePack[], input: AddTermInput): PackEditBuild {
  const termId = toTermId(input.term);
  if (!KEBAB_ID.test(termId)) return { kind: 'refused', problem: `"${input.term}" does not make a glossary id.` };
  const clash = findGlossaryClash(modules, termId, input.term);
  if (clash) return { kind: 'refused', problem: `The glossary already has "${clash.term}" as [[${clash.id}]].` };
  const entry: GlossaryTerm = { id: termId, term: input.term, definition: input.definition };
  const forms = listTermForms(entry, []).forms;
  for (const pack of modules) {
    const marked = markFirstUse(pack, termId, forms);
    if (!marked) continue;
    return {
      kind: 'built',
      pack: { ...marked.pack, glossary: [...(pack.glossary ?? []), entry] },
      change: {
        kind: 'term',
        where: `Glossary · ${pack.title}`,
        location: { moduleId: pack.id, sectionId: marked.section.id, blockIndex: marked.blockIndex },
        term: input.term,
        definition: input.definition,
        firstUse: describeFirstUse(marked)
      }
    };
  }
  return {
    kind: 'refused',
    problem: `No module uses "${input.term}" in a paragraph, list or callout, so there is nowhere to mark it.`
  };
}
