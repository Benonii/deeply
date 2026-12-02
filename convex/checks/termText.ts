import { TERM_MARK } from '../lib/lessonMarks';
import type { GlossaryTerm } from '../lib/courseSchema';
import type { TermForms, TermMention, TextPlace } from './types';

const INLINE_CODE = /`[^`\n]*`/g;

const MARKDOWN_LINK = /\[[^\]\n]+\]\(https?:\/\/[^)\s]+\)/g;

const ACRONYM = /(?<![A-Za-z0-9_-])[A-Z][A-Z0-9]*[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*(?:s)?(?![A-Za-z0-9_-])/g;

const EXPLANATION_AFTER =
  /^(?:e?s)?(?:\s*\(|\s*,\s*(?:a|an|the|which|that|or|meaning)\b|\s+(?:is|are|means|stands for)\b|\s*[—–:])/i;

const ALIAS_IN_PARENTHESES = /(?<=\s)\(([^)]*[A-Za-z][^)]*)\)/g;

const EXPLANATION_BEFORE = /\b(?:called|named|known as|short for)\s+$/i;

function blankOut(text: string, pattern: RegExp): string {
  return text.replace(pattern, (match) => ' '.repeat(match.length));
}

export function readPlainText(text: string): string {
  return blankOut(blankOut(blankOut(text, TERM_MARK), MARKDOWN_LINK), INLINE_CODE);
}

function escapePattern(phrase: string): string {
  return phrase
    .trim()
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\s+/g, '\\s+');
}

export function isAcronym(word: string): boolean {
  return new RegExp(`^${ACRONYM.source}$`).test(word);
}

export function findMentions(plainText: string, form: string): TermMention[] {
  const escaped = escapePattern(form);
  if (escaped.length === 0) return [];
  const flags = isAcronym(form) ? 'g' : 'gi';
  const pattern = new RegExp(`(?<![A-Za-z0-9_-])${escaped}(?:e?s)?(?![A-Za-z0-9_-])`, flags);
  return [...plainText.matchAll(pattern)].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
    text: match[0]
  }));
}

export function findAcronyms(plainText: string): TermMention[] {
  return [...plainText.matchAll(ACRONYM)].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
    text: match[0]
  }));
}

export function normalizeAcronym(word: string): string {
  return word.replace(/s$/, '');
}

export function isExplainedAt(text: string, mention: TermMention): boolean {
  return EXPLANATION_AFTER.test(text.slice(mention.end)) || EXPLANATION_BEFORE.test(text.slice(0, mention.start));
}

export function listTermForms(term: GlossaryTerm, markDisplays: string[]): TermForms {
  const outside = term.term.replace(ALIAS_IN_PARENTHESES, ' ').trim();
  const inside = [...term.term.matchAll(ALIAS_IN_PARENTHESES)].map((match) => match[1].trim());
  const forms = [outside, ...inside, ...markDisplays].filter((form) => form.length > 0);
  return { id: term.id, term: term.term, forms: [...new Set(forms)] };
}

export function listFormWords(forms: string[]): Set<string> {
  const words = forms.flatMap((form) => form.match(/[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*/g) ?? []);
  return new Set([...words, ...words.flatMap((word) => word.split('-'))].map(normalizeAcronym));
}

export function isBefore(left: TextPlace | undefined, right: TextPlace | undefined): boolean {
  if (left === undefined) return false;
  if (right === undefined) return true;
  return left.field < right.field || (left.field === right.field && left.offset < right.offset);
}

export function splitDefinitionMark(id: string): string | null {
  const separator = id.indexOf('::');
  return separator === -1 ? null : id.slice(0, separator).trim();
}

export function isTaughtInModule(term: GlossaryTerm, moduleId: string): boolean {
  if (term.taughtInParent !== undefined) return false;
  return term.taughtIn === undefined || term.taughtIn === moduleId;
}
