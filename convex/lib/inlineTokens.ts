import { LESSON_MARK, parseDefinitionMark, parseTermReferences } from './lessonMarks';

import type { InlineToken } from './types';

const GAP = String.raw`[\s\u200B\u2060\uFEFF]*`;

const CODE = '`[^`\\n]+`';

const PLAIN_UNIT = `${CODE}|\`(?![^\`\\n]+\`)|[^*\`\\n]`;

const BOLD = String.raw`\*\*(?:${PLAIN_UNIT}|\*[^*\n]+\*)+\*\*`;

const EMPHASIS = String.raw`\*(?!\s)(?:${PLAIN_UNIT}|\*\*[^*\n]+\*\*)+\*`;

const LINK_LABEL = String.raw`\[(?:[^\[\]\n]|${LESSON_MARK.source})+\]`;

const LINK_ADDRESS = String.raw`(?:https?:\/\/|\/chat\/)[^)\s\u200B\u2060\uFEFF]+`;

const INLINE = new RegExp(
  [
    `(${CODE})`,
    `(${LESSON_MARK.source})`,
    String.raw`(\[\^[A-Za-z0-9_-]+\])`,
    `(${BOLD})`,
    `(${EMPHASIS})`,
    String.raw`(${LINK_LABEL})\(${GAP}(${LINK_ADDRESS})${GAP}\)`
  ].join('|'),
  'g'
);

function readToken(match: RegExpExecArray): InlineToken {
  const [token, code, lessonMark, citation, bold, emphasis, linkLabel, href] = match;
  if (code) return { kind: 'code', text: code.slice(1, -1) };
  const definition = lessonMark ? parseDefinitionMark(lessonMark) : null;
  if (definition)
    return {
      kind: 'definition',
      text: readPlainText(definition.display),
      definition: readPlainText(definition.definition)
    };
  if (lessonMark) {
    const [reference] = parseTermReferences(lessonMark);
    return { kind: 'term', termId: reference.id, text: readPlainText(reference.display) };
  }
  if (citation) return { kind: 'citation', text: citation.slice(2, -1) };
  if (bold) return { kind: 'bold', text: bold.slice(2, -2) };
  if (emphasis) return { kind: 'emphasis', text: emphasis.slice(1, -1) };
  if (linkLabel && href) return { kind: 'link', text: readPlainText(linkLabel.slice(1, -1)), href };
  return { kind: 'text', text: token };
}

function readTokenPlainText(token: InlineToken): string {
  if (token.kind === 'citation') return '';
  if (token.kind === 'bold' || token.kind === 'emphasis') return readPlainText(token.text);
  return token.text;
}

function readPlainText(text: string): string {
  return readInlineTokens(text).map(readTokenPlainText).join('');
}

export function readInlineTokens(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) tokens.push({ kind: 'text', text: text.slice(last, match.index) });
    tokens.push(readToken(match));
    last = match.index + match[0].length;
  }
  if (last < text.length) tokens.push({ kind: 'text', text: text.slice(last) });
  return tokens;
}
