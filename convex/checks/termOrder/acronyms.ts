import { TERM_MARK } from '../../lib/lessonMarks';
import { findAcronyms, isBefore, isExplainedAt } from '../termText';
import { normalizeAcronym, readPlainText, splitDefinitionMark } from '../termText';
import { describeWord } from './describeWord';
import { termOrderThresholds } from './thresholds';
import type { CheckProblem, ReadingField, TextPlace } from '../types';

const KNOWN_ACRONYMS = new Set([...termOrderThresholds.knownAcronyms, ...termOrderThresholds.codeKeywords]);

export function isKnownAcronym(word: string): boolean {
  return KNOWN_ACRONYMS.has(word) || KNOWN_ACRONYMS.has(word.split('-')[0]);
}

function collectDefinedAcronyms(fields: ReadingField[]): Map<string, TextPlace> {
  const defined = new Map<string, TextPlace>();
  const remember = (words: string[], place: TextPlace) => {
    for (const word of words) if (!defined.has(normalizeAcronym(word))) defined.set(normalizeAcronym(word), place);
  };
  fields.forEach((field, index) => {
    if (field.isKeyTerm)
      remember(
        findAcronyms(field.text).map((mention) => mention.text),
        { field: index, offset: 0, where: field.where }
      );
    for (const match of field.text.matchAll(TERM_MARK)) {
      const display = splitDefinitionMark(match[1]);
      if (display !== null)
        remember(
          findAcronyms(display).map((mention) => mention.text),
          { field: index, offset: match.index, where: field.where }
        );
    }
  });
  return defined;
}

export function findUndefinedAcronyms(fields: ReadingField[], coveredWords: Set<string>): CheckProblem[] {
  const definedAt = collectDefinedAcronyms(fields);
  const seen = new Set<string>();
  const problems: CheckProblem[] = [];
  fields.forEach((field, index) => {
    if (field.isKeyTerm) return;
    const plainText = readPlainText(field.text);
    for (const mention of findAcronyms(plainText)) {
      const word = normalizeAcronym(mention.text);
      if (isKnownAcronym(word) || coveredWords.has(word) || seen.has(word)) continue;
      seen.add(word);
      const place = { field: index, offset: mention.start, where: field.where };
      if (isExplainedAt(plainText, mention) || isBefore(definedAt.get(word), place)) continue;
      problems.push({
        where: field.where,
        message: `"${describeWord(mention.text)}" is used but never taught or defined`
      });
    }
  });
  return problems;
}
