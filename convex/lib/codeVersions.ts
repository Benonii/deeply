import { RunnableLanguage } from './courseSchema';

import type { CodeBlock, CodeVariant, ModulePack } from './courseSchema';
import type { CodeLogicVersion } from './types';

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

const findRunnableLanguage = (version: CodeVariant): CodeLogicVersion['runnable'] =>
  version.runnable ?? RunnableLanguage.safeParse(normalizeLanguage(version.lang)).data;

export function listCodeLogicVersions(pack: ModulePack): CodeLogicVersion[] {
  const versions: CodeLogicVersion[] = [];
  let position = 0;
  for (const section of pack.sections)
    for (const block of section.blocks) {
      if (block.type !== 'code') continue;
      position += 1;
      const { logic } = block;
      if (logic === undefined) continue;
      for (const version of listCodeVersions(block))
        versions.push({
          block: position,
          where: `${section.id}/${block.title ?? `code block ${position}`}`,
          language: version.lang,
          runnable: findRunnableLanguage(version),
          code: version.code,
          logic
        });
    }
  return versions;
}
