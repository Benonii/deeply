import type { NameLanguage } from './declaredNames';

const namesRequiredByLanguage: Record<NameLanguage, string[]> = {
  python: [],
  javascript: [],
  go: ['init'],
  rust: [],
  generic: []
};

export const readableNamesThresholds = {
  languages: {
    python: ['python', 'py', 'python3'],
    javascript: ['javascript', 'js', 'jsx', 'mjs', 'cjs', 'typescript', 'ts', 'tsx'],
    go: ['go', 'golang'],
    rust: ['rust', 'rs']
  } satisfies Partial<Record<NameLanguage, string[]>>,
  languagesWithoutNames: [
    'bash',
    'console',
    'csv',
    'css',
    'diff',
    'dockerfile',
    'env',
    'html',
    'http',
    'ini',
    'json',
    'jsonc',
    'markdown',
    'md',
    'output',
    'plaintext',
    'powershell',
    'sh',
    'shell',
    'sql',
    'stdout',
    'text',
    'toml',
    'txt',
    'xml',
    'yaml',
    'yml',
    'zsh'
  ],
  namesRequiredByLanguage,
  namesInFixNote: 12
};
