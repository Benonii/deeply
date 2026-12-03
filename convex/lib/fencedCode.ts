import type { MarkdownSegment, RunnableCodeLanguage } from './types';

const FENCED_CODE = /```([\w+-]*)((?:[ \t]+[\w=+-]+)*)[ \t]*\n?([\s\S]*?)(```|$)/g;

const RUNNABLE_LANGUAGES: RunnableCodeLanguage[] = ['python', 'javascript', 'typescript'];

function readRunnableLanguage(attributes: string): RunnableCodeLanguage | undefined {
  const runAttribute = /(?:^|\s)run=([\w-]+)/.exec(attributes)?.[1];
  return RUNNABLE_LANGUAGES.find((language) => language === runAttribute);
}

export function writeCodeFence(language: string, code: string, runnable?: RunnableCodeLanguage): string {
  const opening = runnable ? `${language} run=${runnable}` : language;
  return `\`\`\`${opening}\n${code.replace(/^\n+/, '').replace(/\s+$/, '')}\n\`\`\``;
}

export function readMarkdownSegments(text: string): MarkdownSegment[] {
  const segments: MarkdownSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(FENCED_CODE)) {
    const [fence, language = '', attributes = '', code = '', closing = ''] = match;
    if (match.index > last) segments.push({ kind: 'prose', text: text.slice(last, match.index) });
    const runnable = readRunnableLanguage(attributes);
    segments.push({
      kind: 'code',
      text: code.replace(/\s+$/, ''),
      language,
      ...(runnable ? { runnable } : {}),
      isClosed: closing === '```',
      fence
    });
    last = match.index + fence.length;
  }
  if (last < text.length) segments.push({ kind: 'prose', text: text.slice(last) });
  return segments;
}
