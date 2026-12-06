import type { HighlightLanguage, TokenRule } from '../types';

const listWords = (words: string): Set<string> => new Set(words.split(' '));

const NO_WORDS = new Set<string>();

const C_COMMENT: TokenRule = { kind: 'comment', pattern: /\/\/[^\n]*|\/\*[\s\S]*?\*\// };

const CURLY_RULES: TokenRule[] = [
  C_COMMENT,
  { kind: 'string', pattern: /`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/ },
  { kind: 'number', pattern: /\b(?:0[xXoObB][\da-fA-F_]+|\d[\d_]*(?:\.[\d_]*)?(?:[eE][+-]?\d+)?)n?\b/ },
  { kind: 'call', pattern: /[A-Za-z_$][\w$]*(?=\s*\()/ },
  { kind: 'word', pattern: /[A-Za-z_$][\w$]*/ }
];

const CONVEX_CONTEXT_NAMES = listWords('ctx db v api internal');

const SCRIPT: HighlightLanguage = {
  rules: CURLY_RULES,
  keywords: listWords(
    'import from export const let var async await return function if else for of in new throw try catch default type interface extends as while break continue null undefined true false typeof'
  ),
  builtins: NO_WORDS,
  contextNames: CONVEX_CONTEXT_NAMES,
  typeNames: listWords('string number bigint boolean symbol object unknown never void any'),
  colorsCapitalizedNamesAsTypes: true,
  isCaseInsensitive: false
};

const RUST: HighlightLanguage = {
  ...SCRIPT,
  keywords: listWords(
    'fn pub impl struct enum match let mut self Self use mod async await where trait crate super dyn move ref loop unsafe const static type return if else for in while break continue true false Some None Ok Err'
  ),
  typeNames: listWords('u8 u16 u32 u64 u128 usize i8 i16 i32 i64 i128 isize f32 f64 bool char str')
};

const PYTHON: HighlightLanguage = {
  rules: [
    { kind: 'comment', pattern: /#[^\n]*/ },
    {
      kind: 'string',
      pattern:
        /(?:\b[rRbBuUfF]{1,2})?(?:"""[\s\S]*?(?:"""|(?![\s\S]))|'''[\s\S]*?(?:'''|(?![\s\S]))|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)/
    },
    { kind: 'decorator', pattern: /@[A-Za-z_][\w.]*/ },
    { kind: 'number', pattern: /\b(?:0[xXoObB][\da-fA-F_]+|\d[\d_]*(?:\.[\d_]*)?(?:[eE][+-]?\d+)?[jJ]?)\b/ },
    { kind: 'call', pattern: /[A-Za-z_]\w*(?=\s*\()/ },
    { kind: 'word', pattern: /[A-Za-z_]\w*/ }
  ],
  keywords: listWords(
    'def class return yield if elif else for while in not and or import from as with try except finally raise lambda None True False async await pass break continue global nonlocal is del assert'
  ),
  builtins: listWords(
    'print len range bytes bytearray str int float bool list dict set frozenset tuple type object isinstance issubclass enumerate zip map filter sorted reversed sum min max abs round divmod pow open iter next repr hash id input super any all chr ord hex bin format getattr setattr hasattr callable vars dir Exception ValueError TypeError KeyError IndexError AttributeError RuntimeError StopIteration'
  ),
  contextNames: NO_WORDS,
  typeNames: NO_WORDS,
  colorsCapitalizedNamesAsTypes: false,
  isCaseInsensitive: false
};

const SHELL: HighlightLanguage = {
  rules: [
    { kind: 'comment', pattern: /(?<![^\s])#[^\n]*/ },
    { kind: 'string', pattern: /"(?:\\.|[^"\\])*"|'[^']*'/ },
    { kind: 'variable', pattern: /\$\{[^}\n]*\}|\$[A-Za-z_]\w*|\$[0-9@#?*!$-]/ },
    { kind: 'command', pattern: /(?<=(?:^|[|;&(]|^\$)[ \t]*)[A-Za-z_][\w.-]*/ },
    { kind: 'number', pattern: /\b\d+\b/ },
    { kind: 'word', pattern: /[A-Za-z_]\w*/ }
  ],
  keywords: listWords(
    'if then else elif fi for in do done while until case esac function return export local readonly unset exit source alias'
  ),
  builtins: NO_WORDS,
  contextNames: NO_WORDS,
  typeNames: NO_WORDS,
  colorsCapitalizedNamesAsTypes: false,
  isCaseInsensitive: false
};

const JSON_DATA: HighlightLanguage = {
  rules: [
    C_COMMENT,
    { kind: 'key', pattern: /"(?:\\.|[^"\\\n])*"(?=\s*:)/ },
    { kind: 'string', pattern: /"(?:\\.|[^"\\\n])*"/ },
    { kind: 'number', pattern: /-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/ },
    { kind: 'word', pattern: /[A-Za-z_]\w*/ }
  ],
  keywords: listWords('true false null'),
  builtins: NO_WORDS,
  contextNames: NO_WORDS,
  typeNames: NO_WORDS,
  colorsCapitalizedNamesAsTypes: false,
  isCaseInsensitive: false
};

const SQL: HighlightLanguage = {
  rules: [
    { kind: 'comment', pattern: /--[^\n]*|\/\*[\s\S]*?\*\// },
    { kind: 'string', pattern: /'(?:''|[^'])*'/ },
    { kind: 'number', pattern: /\b\d+(?:\.\d+)?\b/ },
    { kind: 'call', pattern: /[A-Za-z_]\w*(?=\s*\()/ },
    { kind: 'word', pattern: /[A-Za-z_]\w*/ }
  ],
  keywords: listWords(
    'select from where and or not in is null as join left right inner outer full cross on group by order asc desc having limit offset insert into values update set delete create alter drop table index view primary key foreign references unique default distinct union all exists between like case when then else end with returning begin commit rollback true false'
  ),
  builtins: NO_WORDS,
  contextNames: NO_WORDS,
  typeNames: NO_WORDS,
  colorsCapitalizedNamesAsTypes: false,
  isCaseInsensitive: true
};

const PLAIN_TEXT: HighlightLanguage = { ...JSON_DATA, rules: [], keywords: NO_WORDS };

const LANGUAGES_BY_NAME: Record<string, HighlightLanguage> = {
  py: PYTHON,
  python: PYTHON,
  python3: PYTHON,
  rs: RUST,
  rust: RUST,
  sh: SHELL,
  bash: SHELL,
  zsh: SHELL,
  shell: SHELL,
  console: SHELL,
  json: JSON_DATA,
  jsonc: JSON_DATA,
  sql: SQL,
  text: PLAIN_TEXT,
  txt: PLAIN_TEXT,
  plaintext: PLAIN_TEXT
};

export const resolveLanguage = (lang: string): HighlightLanguage => LANGUAGES_BY_NAME[lang.toLowerCase()] ?? SCRIPT;
