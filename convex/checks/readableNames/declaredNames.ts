export type NameLanguage = 'python' | 'javascript' | 'go' | 'rust' | 'generic';

export interface Token {
  kind: 'name' | 'literal' | 'punct' | 'newline';
  text: string;
  line: number;
  depth: number;
}

export interface DeclaredName {
  name: string;
  line: number;
}

interface Syntax {
  lineComments: string[];
  blockComments: boolean;
  backtickStrings: boolean;
  backtickRaw: boolean;
  tripleQuotes: boolean;
  multilineStrings: boolean;
  stringPrefixes: RegExp | null;
  rawHashStrings: boolean;
  charLiterals: boolean;
}

const SYNTAX: Record<NameLanguage, Syntax> = {
  python: {
    lineComments: ['#'],
    blockComments: false,
    backtickStrings: false,
    backtickRaw: false,
    tripleQuotes: true,
    multilineStrings: false,
    stringPrefixes: /^(?:r|b|f|u|rb|br|fr|rf)$/i,
    rawHashStrings: false,
    charLiterals: false
  },
  javascript: {
    lineComments: ['//'],
    blockComments: true,
    backtickStrings: true,
    backtickRaw: false,
    tripleQuotes: false,
    multilineStrings: false,
    stringPrefixes: null,
    rawHashStrings: false,
    charLiterals: false
  },
  go: {
    lineComments: ['//'],
    blockComments: true,
    backtickStrings: true,
    backtickRaw: true,
    tripleQuotes: false,
    multilineStrings: false,
    stringPrefixes: null,
    rawHashStrings: false,
    charLiterals: false
  },
  rust: {
    lineComments: ['//'],
    blockComments: true,
    backtickStrings: false,
    backtickRaw: false,
    tripleQuotes: false,
    multilineStrings: true,
    stringPrefixes: /^b$/,
    rawHashStrings: true,
    charLiterals: true
  },
  generic: {
    lineComments: ['#', '//', '--'],
    blockComments: true,
    backtickStrings: true,
    backtickRaw: false,
    tripleQuotes: true,
    multilineStrings: false,
    stringPrefixes: null,
    rawHashStrings: false,
    charLiterals: false
  }
};

const OPERATORS = [
  '...',
  '**=',
  '//=',
  '>>=',
  '<<=',
  '===',
  '!==',
  '=>',
  '->',
  '::',
  ':=',
  '==',
  '!=',
  '<=',
  '>=',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
  '&=',
  '|=',
  '^=',
  '&&',
  '||',
  '??',
  '?.',
  '**',
  '//',
  '++',
  '--'
];

const OPENERS = new Set(['(', '[', '{']);
const CLOSERS = new Set([')', ']', '}']);

const CHAR_LITERAL = /'(?:\\(?:u\{[0-9a-fA-F]+\}|x[0-9a-fA-F]{2}|.)|[^'\\\n])'/y;
const WORD = /[A-Za-z_$][A-Za-z0-9_$]*/y;
const NUMBER = /[0-9][0-9A-Za-z_.]*/y;

function countNewlines(text: string): number {
  return text.split('\n').length - 1;
}

function readMatch(pattern: RegExp, code: string, start: number): string | null {
  pattern.lastIndex = start;
  const match = pattern.exec(code);
  return match === null ? null : match[0];
}

function endOfQuoted(code: string, start: number, syntax: Syntax): number {
  const quote = code[start];
  if (syntax.tripleQuotes && code.startsWith(quote.repeat(3), start)) {
    const closing = code.indexOf(quote.repeat(3), start + 3);
    return closing === -1 ? code.length : closing + 3;
  }
  const raw = quote === '`' && syntax.backtickRaw;
  const crossesLines = quote === '`' || syntax.multilineStrings;
  let index = start + 1;
  while (index < code.length) {
    const character = code[index];
    if (character === '\\' && !raw) {
      index += 2;
      continue;
    }
    if (character === quote) return index + 1;
    if (character === '\n' && !crossesLines) return index;
    index += 1;
  }
  return code.length;
}

function endOfRawHashString(code: string, start: number): number | null {
  const opening = readMatch(/#*"/y, code, start);
  if (opening === null) return null;
  const closing = `"${'#'.repeat(opening.length - 1)}`;
  const found = code.indexOf(closing, start + opening.length);
  return found === -1 ? code.length : found + closing.length;
}

export function tokenize(code: string, language: NameLanguage): Token[] {
  const syntax = SYNTAX[language];
  const tokens: Token[] = [];
  let depth = 0;
  let line = 1;
  let index = 0;
  const push = (kind: Token['kind'], text: string) => tokens.push({ kind, text, line, depth });
  const skipTo = (stop: number) => {
    line += countNewlines(code.slice(index, stop));
    index = stop;
  };
  const isQuote = (character: string) =>
    character === '"' || (character === "'" && !syntax.charLiterals) || (character === '`' && syntax.backtickStrings);
  while (index < code.length) {
    const character = code[index];
    if (character === '\n') {
      push('newline', '\n');
      line += 1;
      index += 1;
      continue;
    }
    if (/\s/.test(character)) {
      index += 1;
      continue;
    }
    if (syntax.lineComments.some((marker) => code.startsWith(marker, index))) {
      const stop = code.indexOf('\n', index);
      index = stop === -1 ? code.length : stop;
      continue;
    }
    if (syntax.blockComments && code.startsWith('/*', index)) {
      const closing = code.indexOf('*/', index + 2);
      skipTo(closing === -1 ? code.length : closing + 2);
      continue;
    }
    if (isQuote(character)) {
      push('literal', character);
      skipTo(endOfQuoted(code, index, syntax));
      continue;
    }
    if (character === "'" && syntax.charLiterals) {
      const literal = readMatch(CHAR_LITERAL, code, index);
      if (literal !== null) {
        push('literal', literal);
        index += literal.length;
        continue;
      }
      const lifetime = readMatch(WORD, code, index + 1) ?? '';
      index += 1 + lifetime.length;
      continue;
    }
    const word = readMatch(WORD, code, index);
    if (word !== null) {
      const after = index + word.length;
      if (syntax.stringPrefixes?.test(word) && isQuote(code[after] ?? '')) {
        push('literal', word);
        index = after;
        skipTo(endOfQuoted(code, index, syntax));
        continue;
      }
      if (syntax.rawHashStrings && (word === 'r' || word === 'br')) {
        const stop = endOfRawHashString(code, after);
        if (stop !== null) {
          push('literal', word);
          index = after;
          skipTo(stop);
          continue;
        }
      }
      push('name', word);
      index = after;
      continue;
    }
    const number = readMatch(NUMBER, code, index);
    if (number !== null) {
      push('literal', number);
      index += number.length;
      continue;
    }
    const operator = OPERATORS.find((candidate) => code.startsWith(candidate, index)) ?? character;
    if (CLOSERS.has(operator)) depth = Math.max(0, depth - 1);
    push('punct', operator);
    if (OPENERS.has(operator)) depth += 1;
    index += operator.length;
  }
  return tokens;
}

const PYTHON_KEYWORDS = new Set(
  'False None True and as assert async await break case class continue def del elif else except finally for from global if import in is lambda match nonlocal not or pass raise return try type while with yield self cls'.split(
    ' '
  )
);

const JAVASCRIPT_KEYWORDS = new Set(
  'abstract any as async await boolean break case catch class const constructor continue debugger declare default delete do else enum export extends false finally for from function get if implements import in infer instanceof interface keyof let module namespace never new null number object of package private protected public readonly return satisfies set static string super switch symbol this throw true try type typeof undefined unknown var void while with yield'.split(
    ' '
  )
);

const GO_KEYWORDS = new Set(
  'break case chan const continue default defer else fallthrough false for func go goto if import interface iota map nil package range return select struct switch true type var'.split(
    ' '
  )
);

const RUST_KEYWORDS = new Set(
  'as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while'.split(
    ' '
  )
);

const GENERIC_KEYWORDS = new Set([
  ...PYTHON_KEYWORDS,
  ...JAVASCRIPT_KEYWORDS,
  ...GO_KEYWORDS,
  ...RUST_KEYWORDS,
  ...'auto char double float int local long my short signed unsigned val'.split(' ')
]);

const KEYWORDS: Record<NameLanguage, Set<string>> = {
  python: PYTHON_KEYWORDS,
  javascript: JAVASCRIPT_KEYWORDS,
  go: GO_KEYWORDS,
  rust: RUST_KEYWORDS,
  generic: GENERIC_KEYWORDS
};

function findClosing(tokens: Token[], open: number): number {
  const depth = tokens[open].depth;
  for (let index = open + 1; index < tokens.length; index++)
    if (CLOSERS.has(tokens[index].text) && tokens[index].depth === depth) return index;
  return tokens.length;
}

function findOpening(tokens: Token[], close: number): number {
  const depth = tokens[close].depth;
  for (let index = close - 1; index >= 0; index--)
    if (OPENERS.has(tokens[index].text) && tokens[index].depth === depth) return index;
  return -1;
}

function splitTopLevel(tokens: Token[], open: number, close: number): Token[][] {
  const depth = tokens[open].depth + 1;
  const parts: Token[][] = [[]];
  for (let index = open + 1; index < close; index++) {
    const token = tokens[index];
    if (token.kind === 'newline') continue;
    if (token.text === ',' && token.depth === depth) parts.push([]);
    else parts[parts.length - 1].push(token);
  }
  return parts.filter((part) => part.length > 0);
}

function splitByComma(tokens: Token[]): Token[][] {
  if (tokens.length === 0) return [];
  const depth = tokens[0].depth;
  const parts: Token[][] = [[]];
  for (const token of tokens) {
    if (token.text === ',' && token.depth === depth) parts.push([]);
    else parts[parts.length - 1].push(token);
  }
  return parts.filter((part) => part.length > 0);
}

function isStatementStart(tokens: Token[], index: number): boolean {
  const previous = tokens[index - 1];
  return previous === undefined || (previous.kind === 'newline' && previous.depth === 0) || previous.text === ';';
}

type Collect = (token: Token | undefined) => void;

function pythonTargets(tokens: Token[], start: number, collect: Collect) {
  const targets: Token[] = [];
  let index = start;
  for (; index < tokens.length; index++) {
    const token = tokens[index];
    const previous = tokens[index - 1];
    const afterValue = index > start && (previous.kind === 'name' || previous.text === ')' || previous.text === ']');
    if (token.kind === 'name') targets.push(token);
    else if (token.text === '(' || token.text === '[') {
      if (afterValue) return;
    } else if (token.text !== ',' && token.text !== '*' && token.text !== ')' && token.text !== ']') break;
  }
  const stop = tokens[index];
  if (stop?.text === '=') targets.forEach(collect);
  if (stop?.text === ':' && targets.length === 1 && index === start + 1) collect(targets[0]);
}

function pythonParameters(tokens: Token[], open: number, collect: Collect) {
  for (const part of splitTopLevel(tokens, open, findClosing(tokens, open))) {
    const first = part.find((token) => token.text !== '*' && token.text !== '**' && token.text !== '/');
    if (first?.kind === 'name') collect(first);
  }
}

function extractPython(tokens: Token[], collect: Collect) {
  let importLine = false;
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    const next = tokens[index + 1];
    if (isStatementStart(tokens, index)) {
      importLine = token.text === 'import' || token.text === 'from';
      pythonTargets(tokens, index, collect);
    }
    if (token.kind !== 'name') continue;
    if (next?.text === ':=') collect(token);
    if ((token.text === 'def' || token.text === 'class') && next?.kind === 'name') {
      collect(next);
      if (token.text === 'def' && tokens[index + 2]?.text === '(') pythonParameters(tokens, index + 2, collect);
    }
    if (token.text === 'as' && !importLine) collect(next);
    if (token.text === 'for') {
      for (let cursor = index + 1; cursor < tokens.length && tokens[cursor].text !== 'in'; cursor++)
        if (tokens[cursor].kind === 'name' && tokens[cursor - 1].text !== '.') collect(tokens[cursor]);
    }
    if (token.text === 'lambda') {
      const parts: Token[][] = [[]];
      for (let cursor = index + 1; cursor < tokens.length; cursor++) {
        const part = tokens[cursor];
        if (part.depth === token.depth && part.text === ':') break;
        if (part.depth === token.depth && part.text === ',') parts.push([]);
        else parts[parts.length - 1].push(part);
      }
      for (const part of parts) collect(part.find((candidate) => candidate.kind === 'name'));
    }
  }
}

function bindingNames(part: Token[], collect: Collect) {
  const tokens = part.filter(
    (token) => !['...', 'public', 'private', 'protected', 'readonly', 'override'].includes(token.text)
  );
  const first = tokens[0];
  if (first === undefined) return;
  if (first.kind === 'name') {
    collect(first);
    return;
  }
  if (first.text !== '[' && first.text !== '{') return;
  const close = tokens.findIndex((token, index) => index > 0 && token.depth === first.depth && CLOSERS.has(token.text));
  const inner = tokens.slice(1, close === -1 ? tokens.length : close);
  for (const entryTokens of splitByComma(inner)) {
    const cleaned = entryTokens.filter((token) => token.text !== '...');
    const keyed = cleaned.findIndex((token) => token.text === ':' && token.depth === cleaned[0].depth);
    if (first.text === '{' && keyed !== -1) bindingNames(cleaned.slice(keyed + 1), collect);
    else bindingNames(cleaned, collect);
  }
}

function javascriptDeclarators(tokens: Token[], start: number, collect: Collect) {
  const depth = tokens[start - 1].depth;
  let index = start;
  while (index < tokens.length) {
    const first = tokens[index];
    if (first === undefined) return;
    const end = first.text === '[' || first.text === '{' ? findClosing(tokens, index) + 1 : index + 1;
    bindingNames(tokens.slice(index, end), collect);
    let cursor = end;
    for (; cursor < tokens.length; cursor++) {
      const token = tokens[cursor];
      if (token.depth < depth || (token.depth === depth && CLOSERS.has(token.text))) return;
      if (token.depth !== depth) continue;
      if (token.text === ';' || token.text === 'of' || token.text === 'in' || token.kind === 'newline') return;
      if (token.text === ',') break;
    }
    index = cursor + 1;
  }
}

function javascriptParameters(tokens: Token[], open: number, collect: Collect) {
  for (const part of splitTopLevel(tokens, open, findClosing(tokens, open))) bindingNames(part, collect);
}

const METHOD_PREFIXES = new Set(['{', '}', ';', '\n', 'async', 'static', 'get', 'set', 'public', 'private', '*']);

function extractJavascript(tokens: Token[], collect: Collect) {
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    const next = tokens[index + 1];
    const previous = tokens[index - 1];
    if (token.text === '=>') {
      if (previous?.kind === 'name') collect(previous);
      if (previous?.text === ')') {
        const open = findOpening(tokens, index - 1);
        if (open !== -1) javascriptParameters(tokens, open, collect);
      }
      continue;
    }
    if (token.kind !== 'name' || previous?.text === '.' || previous?.text === '?.') continue;
    if (['const', 'let', 'var'].includes(token.text)) javascriptDeclarators(tokens, index + 1, collect);
    if (token.text === 'catch' && next?.text === '(') javascriptParameters(tokens, index + 1, collect);
    if (['class', 'interface', 'enum'].includes(token.text) && next?.kind === 'name') collect(next);
    if (token.text === 'type' && next?.kind === 'name' && ['=', '<'].includes(tokens[index + 2]?.text ?? ''))
      collect(next);
    if (token.text === 'function') {
      let cursor = index + 1;
      if (tokens[cursor]?.text === '*') cursor += 1;
      if (tokens[cursor]?.kind === 'name') collect(tokens[cursor++]);
      if (tokens[cursor]?.text === '<') while (cursor < tokens.length && tokens[cursor].text !== '(') cursor += 1;
      if (tokens[cursor]?.text === '(') javascriptParameters(tokens, cursor, collect);
      continue;
    }
    const startsMethod = previous === undefined || METHOD_PREFIXES.has(previous.text);
    if (next?.text === '(' && startsMethod && !JAVASCRIPT_KEYWORDS.has(token.text)) {
      const close = findClosing(tokens, index + 1);
      const after = tokens[close + 1]?.text;
      if (after === '{' || after === ':') {
        collect(token);
        javascriptParameters(tokens, index + 1, collect);
      }
    }
  }
}

function goParameters(tokens: Token[], open: number, collect: Collect) {
  const parts = splitTopLevel(tokens, open, findClosing(tokens, open));
  const isNamed = (part: Token[]) => part[0].kind === 'name' && part[1] !== undefined && part[1].text !== '.';
  if (!parts.some(isNamed)) return;
  for (const part of parts) if (part[0].kind === 'name' && part[1]?.text !== '.') collect(part[0]);
}

function goNameList(tokens: Token[], start: number, collect: Collect) {
  let cursor = start;
  while (tokens[cursor]?.kind === 'name') {
    collect(tokens[cursor]);
    if (tokens[cursor + 1]?.text !== ',') return;
    cursor += 2;
  }
}

function extractGo(tokens: Token[], collect: Collect) {
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    const next = tokens[index + 1];
    if (token.text === ':=') {
      let cursor = index - 1;
      while (tokens[cursor]?.kind === 'name') {
        collect(tokens[cursor]);
        if (tokens[cursor - 1]?.text !== ',') break;
        cursor -= 2;
      }
      continue;
    }
    if (token.kind !== 'name' || tokens[index - 1]?.text === '.') continue;
    if ((token.text === 'var' || token.text === 'const') && next !== undefined) {
      if (next.text !== '(') {
        goNameList(tokens, index + 1, collect);
        continue;
      }
      const close = findClosing(tokens, index + 1);
      for (let cursor = index + 2; cursor < close; cursor++)
        if (tokens[cursor - 1].kind === 'newline' || cursor === index + 2) goNameList(tokens, cursor, collect);
      continue;
    }
    if (token.text === 'type' && next?.kind === 'name') collect(next);
    if (token.text === 'func') {
      let cursor = index + 1;
      if (tokens[cursor]?.text === '(') {
        const afterReceiver = findClosing(tokens, cursor) + 1;
        const isMethod =
          tokens[afterReceiver]?.kind === 'name' && ['(', '['].includes(tokens[afterReceiver + 1]?.text ?? '');
        if (isMethod) {
          goParameters(tokens, cursor, collect);
          cursor = afterReceiver;
        }
      }
      if (tokens[cursor]?.kind === 'name') collect(tokens[cursor++]);
      if (tokens[cursor]?.text === '[') cursor = findClosing(tokens, cursor) + 1;
      if (tokens[cursor]?.text !== '(') continue;
      goParameters(tokens, cursor, collect);
      cursor = findClosing(tokens, cursor) + 1;
      if (tokens[cursor]?.text === '(') goParameters(tokens, cursor, collect);
    }
  }
}

function rustPatternNames(part: Token[], collect: Collect) {
  part.forEach((token, index) => {
    if (token.kind !== 'name' || /^[A-Z]/.test(token.text)) return;
    const following = part[index + 1]?.text;
    const preceding = part[index - 1]?.text;
    if (following === '(' || following === '{' || following === '::' || following === '!') return;
    if (preceding === '::' || preceding === '.') return;
    if (following === ':' && token.depth > part[0].depth) return;
    collect(token);
  });
}

function rustPatternUntil(tokens: Token[], start: number, stops: string[], collect: Collect) {
  const depth = tokens[start - 1].depth;
  const pattern: Token[] = [];
  for (let cursor = start; cursor < tokens.length; cursor++) {
    const token = tokens[cursor];
    if (token.depth === depth && (stops.includes(token.text) || token.text === ';')) break;
    pattern.push(token);
  }
  rustPatternNames(pattern, collect);
}

function rustParameters(tokens: Token[], open: number, collect: Collect) {
  for (const part of splitTopLevel(tokens, open, findClosing(tokens, open))) {
    const typed = part.findIndex((token) => token.text === ':' && token.depth === part[0].depth);
    rustPatternNames(typed === -1 ? part : part.slice(0, typed), collect);
  }
}

const CLOSURE_PREFIXES = new Set(['(', ',', '=', 'move', '{', ';', 'return', '=>', '\n']);

function extractRust(tokens: Token[], collect: Collect) {
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    const next = tokens[index + 1];
    const previous = tokens[index - 1];
    if (token.text === '|' && (previous === undefined || CLOSURE_PREFIXES.has(previous.text))) {
      const parameters: Token[] = [];
      let cursor = index + 1;
      for (; cursor < tokens.length && !(tokens[cursor].text === '|' && tokens[cursor].depth === token.depth); cursor++)
        parameters.push(tokens[cursor]);
      for (const part of splitByComma(parameters)) {
        const typed = part.findIndex((candidate) => candidate.text === ':' && candidate.depth === part[0].depth);
        rustPatternNames(typed === -1 ? part : part.slice(0, typed), collect);
      }
      index = cursor;
      continue;
    }
    if (token.kind !== 'name' || previous?.text === '.' || previous?.text === '::') continue;
    if (token.text === 'let') rustPatternUntil(tokens, index + 1, ['=', ':'], collect);
    if (token.text === 'for') rustPatternUntil(tokens, index + 1, ['in'], collect);
    if (token.text === 'const' || token.text === 'static') {
      const named = next?.text === 'mut' ? tokens[index + 2] : next;
      if (named?.kind === 'name') collect(named);
    }
    if (['struct', 'enum', 'trait', 'type', 'mod', 'union'].includes(token.text) && next?.kind === 'name')
      collect(next);
    if (token.text === 'fn') {
      let cursor = index + 1;
      if (tokens[cursor]?.kind === 'name') collect(tokens[cursor++]);
      if (tokens[cursor]?.text === '<') {
        let angle = 0;
        for (; cursor < tokens.length; cursor++) {
          if (tokens[cursor].text === '<') angle += 1;
          if (tokens[cursor].text === '>') angle -= 1;
          if (angle === 0) break;
        }
        cursor += 1;
      }
      if (tokens[cursor]?.text === '(') rustParameters(tokens, cursor, collect);
    }
  }
}

const DECLARING_WORDS = new Set(['let', 'const', 'var', 'val', 'my', 'local', 'def', 'fn', 'func', 'function', 'sub']);

function extractGeneric(tokens: Token[], collect: Collect) {
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    const next = tokens[index + 1];
    if (token.kind === 'name' && DECLARING_WORDS.has(token.text) && next?.kind === 'name') collect(next);
    if (token.text === ':=' && tokens[index - 1]?.kind === 'name') collect(tokens[index - 1]);
    if (!isStatementStart(tokens, index)) continue;
    let cursor = index;
    while (tokens[cursor]?.kind === 'name') cursor += 1;
    if (cursor > index && tokens[cursor]?.text === '=') collect(tokens[cursor - 1]);
  }
}

const EXTRACTORS: Record<NameLanguage, (tokens: Token[], collect: Collect) => void> = {
  python: extractPython,
  javascript: extractJavascript,
  go: extractGo,
  rust: extractRust,
  generic: extractGeneric
};

export function findDeclaredNames(code: string, language: NameLanguage): DeclaredName[] {
  const keywords = KEYWORDS[language];
  const tokens = tokenize(code, language);
  const positions = new Map(tokens.map((token, index) => [token, index]));
  const declared = new Map<string, Token>();
  const collect: Collect = (token) => {
    if (token === undefined || token.kind !== 'name' || keywords.has(token.text)) return;
    const earlier = declared.get(token.text);
    if (earlier === undefined || (positions.get(token) ?? 0) < (positions.get(earlier) ?? 0))
      declared.set(token.text, token);
  };
  EXTRACTORS[language](tokens, collect);
  return [...declared.values()]
    .sort((left, right) => (positions.get(left) ?? 0) - (positions.get(right) ?? 0))
    .map((token) => ({ name: token.text, line: token.line }));
}
