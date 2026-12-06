import { resolveLanguage } from './highlightLanguages';

import type { CodeToken, HighlightLanguage, TokenClass, TokenRuleKind } from '../types';

const FIXED_CLASSES: Partial<Record<TokenRuleKind, TokenClass>> = {
  comment: 'tk-com',
  string: 'tk-str',
  number: 'tk-num',
  decorator: 'tk-fn',
  key: 'tk-fn',
  variable: 'tk-ctx'
};

const compiledPatterns = new WeakMap<HighlightLanguage, RegExp>();

const readPattern = (language: HighlightLanguage): RegExp => {
  const cached = compiledPatterns.get(language);
  if (cached) return cached;
  const pattern = new RegExp(language.rules.map((rule) => `(${rule.pattern.source})`).join('|'), 'gm');
  compiledPatterns.set(language, pattern);
  return pattern;
};

const isKeyword = (language: HighlightLanguage, text: string): boolean =>
  language.keywords.has(language.isCaseInsensitive ? text.toLowerCase() : text);

const CAPITALIZED_NAME = /^[A-Z][A-Z\d]*[a-z][\w$]*$/;

const isTypeName = (language: HighlightLanguage, text: string): boolean =>
  language.typeNames.has(text) || (language.colorsCapitalizedNamesAsTypes && CAPITALIZED_NAME.test(text));

const classifyWord = (language: HighlightLanguage, text: string): TokenClass | null => {
  if (isKeyword(language, text)) return 'tk-kw';
  if (language.builtins.has(text)) return 'tk-fn';
  if (isTypeName(language, text)) return 'tk-type';
  return language.contextNames.has(text) ? 'tk-ctx' : null;
};

const classifyToken = (language: HighlightLanguage, kind: TokenRuleKind, text: string): TokenClass | null => {
  const fixedClass = FIXED_CLASSES[kind];
  if (fixedClass) return fixedClass;
  if (kind === 'word') return classifyWord(language, text);
  return isKeyword(language, text) ? 'tk-kw' : 'tk-fn';
};

const readRuleKind = (language: HighlightLanguage, match: RegExpExecArray): TokenRuleKind => {
  const groupIndex = match.findIndex((group, index) => index > 0 && group !== undefined);
  return language.rules[groupIndex - 1].kind;
};

export const tokenize = (code: string, lang: string): CodeToken[] => {
  const language = resolveLanguage(lang);
  if (language.rules.length === 0) return code.length > 0 ? [{ text: code, start: 0, className: null }] : [];
  const tokens: CodeToken[] = [];
  let plainStart = 0;
  for (const match of code.matchAll(readPattern(language))) {
    const text = match[0];
    if (match.index > plainStart)
      tokens.push({ text: code.slice(plainStart, match.index), start: plainStart, className: null });
    tokens.push({ text, start: match.index, className: classifyToken(language, readRuleKind(language, match), text) });
    plainStart = match.index + text.length;
  }
  if (plainStart < code.length) tokens.push({ text: code.slice(plainStart), start: plainStart, className: null });
  return tokens;
};
