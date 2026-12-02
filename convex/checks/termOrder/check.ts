import { TERM_MARK, parseTermReferences } from '../../lib/lessonMarks';
import { listReadingFields } from '../moduleText';
import { isBefore, isTaughtInModule, listFormWords, listTermForms } from '../termText';
import { readPlainText, splitDefinitionMark } from '../termText';
import { findUndefinedAcronyms } from './acronyms';
import { findDefinitionProblems } from './definitions';
import { describeWord } from './describeWord';
import { findMentionOfForms } from './mentions';
import type { GlossaryTerm } from '../../lib/courseSchema';
import type { CheckInput, CheckModule, CheckOutcome, CheckProblem } from '../types';
import type { ReadingField, TermForms, TermUse, TextPlace } from '../types';

function listNewTerms({ pack, termsTaughtEarlier }: CheckInput): GlossaryTerm[] {
  const earlierIds = new Set((termsTaughtEarlier ?? []).map((term) => term.id));
  return (pack.glossary ?? []).filter((term) => isTaughtInModule(term, pack.id) && !earlierIds.has(term.id));
}

function listKnownTerms(input: CheckInput, newTerms: GlossaryTerm[]): GlossaryTerm[] {
  const newIds = new Set(newTerms.map((term) => term.id));
  return [...(input.termsTaughtEarlier ?? []), ...(input.pack.glossary ?? []).filter((term) => !newIds.has(term.id))];
}

function collectMarkDisplays(fields: ReadingField[]): Map<string, string[]> {
  const displays = new Map<string, string[]>();
  for (const field of fields)
    for (const reference of parseTermReferences(field.text))
      if (splitDefinitionMark(reference.id) === null)
        displays.set(reference.id, [...(displays.get(reference.id) ?? []), reference.display]);
  return displays;
}

function findTeachingInField(field: ReadingField, forms: TermForms): number | undefined {
  if (field.isKeyTerm) return findMentionOfForms(field.text, forms.forms) === undefined ? undefined : 0;
  const offsets = [...field.text.matchAll(TERM_MARK)]
    .filter((match) => {
      const defined = splitDefinitionMark(match[1]);
      if (defined === null) return match[1].trim() === forms.id;
      return findMentionOfForms(defined, forms.forms) !== undefined;
    })
    .map((match) => match.index);
  return offsets.length === 0 ? undefined : Math.min(...offsets);
}

function findFirstTeaching(fields: ReadingField[], forms: TermForms): TextPlace | undefined {
  for (const [index, field] of fields.entries()) {
    const offset = findTeachingInField(field, forms);
    if (offset !== undefined) return { field: index, offset, where: field.where };
  }
  return undefined;
}

function findFirstUse(fields: ReadingField[], forms: TermForms): TermUse | undefined {
  for (const [index, field] of fields.entries()) {
    if (field.isKeyTerm || field.isKeyTermDefinition) continue;
    const mention = findMentionOfForms(readPlainText(field.text), forms.forms);
    if (mention !== undefined) return { field: index, offset: mention.start, where: field.where, text: mention.text };
  }
  return undefined;
}

function findTermsUsedEarly(fields: ReadingField[], termForms: TermForms[], taughtAt: Map<string, TextPlace>) {
  const problems: CheckProblem[] = [];
  for (const forms of termForms) {
    const used = findFirstUse(fields, forms);
    const taught = taughtAt.get(forms.id);
    if (used === undefined || !isBefore(used, taught)) continue;
    const shown = describeWord(used.text);
    problems.push({
      where: used.where,
      message:
        taught === undefined
          ? `"${shown}" is used but never marked [[${forms.id}]], so the reader never gets its definition`
          : `"${shown}" is used at ${used.where} before it is taught at ${taught.where}`
    });
  }
  return problems;
}

function writeFixNote(problems: CheckProblem[]): string {
  return problems
    .map((problem) => {
      if (problem.message.startsWith('the popover'))
        return `${problem.message}; explain that word in a few plain words inside the same definition, for example "HMAC (a keyed hash that proves who wrote a message)", or rewrite the definition without it`;
      if (problem.message.includes('never taught or defined'))
        return `${problem.where}: ${problem.message}; add a glossary entry and mark it at its first use, or explain it in a few words right where it first appears; if it is a name from code, put it in backticks`;
      return `${problem.where}: ${problem.message}; mark the first use with its glossary id so the definition comes with it, or move the teaching earlier`;
    })
    .join('; ');
}

function checkTermOrder(input: CheckInput): CheckOutcome {
  const fields = listReadingFields(input.pack);
  const displays = collectMarkDisplays(fields);
  const newTerms = listNewTerms(input);
  const newForms = newTerms.map((term) => listTermForms(term, displays.get(term.id) ?? []));
  const knownForms = listKnownTerms(input, newTerms).map((term) => listTermForms(term, displays.get(term.id) ?? []));
  const taughtAt = new Map<string, TextPlace>();
  for (const forms of newForms) {
    const taught = findFirstTeaching(fields, forms);
    if (taught !== undefined) taughtAt.set(forms.id, taught);
  }
  const knownWords = listFormWords(knownForms.flatMap((forms) => forms.forms));
  const coveredWords = listFormWords([...newForms, ...knownForms].flatMap((forms) => forms.forms));
  const problems = [
    ...findTermsUsedEarly(fields, newForms, taughtAt),
    ...findUndefinedAcronyms(fields, coveredWords),
    ...findDefinitionProblems(input, newTerms, { newForms, knownWords, taughtAt })
  ];
  return { pass: problems.length === 0, problems, fixNote: writeFixNote(problems) };
}

export const termOrderCheck: CheckModule = {
  checkId: 'term-order',
  version: '1.0.0',
  stage: 'code',
  run: checkTermOrder
};
