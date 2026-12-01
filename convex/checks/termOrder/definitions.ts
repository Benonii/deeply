import { findAcronyms, isBefore, isExplainedAt } from '../termText';
import { listFormWords, normalizeAcronym, readPlainText } from '../termText';
import { findMentionOfForms } from './mentions';
import { isKnownAcronym } from './acronyms';
import { describeWord } from './describeWord';
import type { GlossaryTerm } from '../../lib/courseSchema';
import type { CheckInput, CheckProblem, DefinitionContext, TermForms } from '../types';

function isKnownWhenOpened(other: TermForms, opened: TermForms, context: DefinitionContext): boolean {
  return isBefore(context.taughtAt.get(other.id), context.taughtAt.get(opened.id));
}

function findUnexplainedInDefinition(term: GlossaryTerm, opened: TermForms, context: DefinitionContext): string[] {
  const plainText = readPlainText(term.definition);
  const ownWords = listFormWords(opened.forms);
  const unexplained: string[] = [];
  for (const other of context.newForms) {
    if (other.id === opened.id || isKnownWhenOpened(other, opened, context)) continue;
    const mention = findMentionOfForms(plainText, other.forms);
    if (mention !== undefined && !isExplainedAt(plainText, mention)) unexplained.push(mention.text);
  }
  const newWords = listFormWords(context.newForms.flatMap((forms) => forms.forms));
  for (const mention of findAcronyms(plainText)) {
    const word = normalizeAcronym(mention.text);
    if (isKnownAcronym(word) || ownWords.has(word) || context.knownWords.has(word) || newWords.has(word)) continue;
    if (!isExplainedAt(plainText, mention)) unexplained.push(mention.text);
  }
  return [...new Set(unexplained)];
}

export function findDefinitionProblems(
  input: CheckInput,
  newTerms: GlossaryTerm[],
  context: DefinitionContext
): CheckProblem[] {
  return newTerms.flatMap((term, index) =>
    findUnexplainedInDefinition(term, context.newForms[index], context).map((word) => ({
      where: `${input.pack.id}/glossary ${term.id}`,
      message: `the popover for "${describeWord(term.term)}" uses "${describeWord(word)}", which the reader has not been taught when they open it`
    }))
  );
}
