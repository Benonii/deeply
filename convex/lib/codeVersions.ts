import type { CodeBlock, CodeVariant } from './courseSchema';

const LANGUAGE_ALIASES: Record<string, string> = {
  py: 'python',
  ts: 'typescript',
  tsx: 'typescript',
  js: 'javascript',
  jsx: 'javascript',
  sh: 'bash',
  shell: 'bash',
  postgresql: 'sql'
};

export function normalizeLanguage(lang: string): string {
  const lowered = lang.trim().toLowerCase();
  return LANGUAGE_ALIASES[lowered] ?? lowered;
}

export function listCodeVersions(block: CodeBlock): CodeVariant[] {
  const { lang, code, runnable, expectedOutput } = block;
  return [
    {
      lang,
      code,
      ...(runnable === undefined ? {} : { runnable }),
      ...(expectedOutput === undefined ? {} : { expectedOutput })
    },
    ...(block.variants ?? [])
  ];
}
