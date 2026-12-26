import { writeBlockMarkdown, writeInlineMarkdown, writeKeyTermsMarkdown } from './blockMarkdown';
import { writePageNumbers } from '../pdf/pageQuotes';
import { listSectionsWithQuiz } from './quiz';

import type { ModulePack } from './courseSchema';
import type { CourseMarkdownSource, CourseModuleStatus, ModuleMarkdownSource, TermNames } from './types';

const SKIP_REASONS: Record<CourseModuleStatus, string> = {
  pending: 'it is not written yet',
  writing: 'it is still being written',
  failed: 'it failed to generate',
  ready: 'it has no content'
};

const UNVERIFIED_NOTE = '> **Unverified.** Some checks on this module did not pass before it was published.';

function writePackMarkdown(pack: ModulePack, termNames: TermNames): string[] {
  const sections = listSectionsWithQuiz(pack).flatMap((section) => [
    `### ${writeInlineMarkdown(section.title, termNames)}`,
    ...section.blocks.map((block) => writeBlockMarkdown(block, termNames))
  ]);
  if (!pack.glossary?.length) return sections;
  const glossaryTerms = pack.glossary.map((glossaryTerm) => ({
    term: glossaryTerm.term,
    def: glossaryTerm.definition
  }));
  return [...sections, '### Glossary', writeKeyTermsMarkdown(glossaryTerms, termNames)];
}

function writeModuleBody(courseModule: ModuleMarkdownSource, termNames: TermNames): string[] {
  if (courseModule.status !== 'ready' || !courseModule.pack)
    return [`*Skipped: ${SKIP_REASONS[courseModule.status]}.*`];
  const pack = writePageNumbers(courseModule.pack, courseModule.pack.pageQuotes);
  return [...(courseModule.isUnverified ? [UNVERIFIED_NOTE] : []), ...writePackMarkdown(pack, termNames)];
}

export function collectTermNames(modules: ModuleMarkdownSource[]): TermNames {
  const termNames = new Map<string, string>();
  for (const courseModule of modules)
    for (const glossaryTerm of courseModule.pack?.glossary ?? [])
      if (!termNames.has(glossaryTerm.id)) termNames.set(glossaryTerm.id, glossaryTerm.term);
  return termNames;
}

export function writeModuleMarkdown(
  courseModule: ModuleMarkdownSource,
  termNames: TermNames = collectTermNames([courseModule])
): string {
  return [
    `## Module ${courseModule.n}: ${writeInlineMarkdown(courseModule.title)}`,
    ...(courseModule.summary ? [writeInlineMarkdown(courseModule.summary, termNames)] : []),
    ...writeModuleBody(courseModule, termNames)
  ].join('\n\n');
}

export function writeCourseMarkdown(course: CourseMarkdownSource): string {
  const modules = [...course.modules].sort((first, second) => first.n - second.n);
  const termNames = collectTermNames(modules);
  return `${[
    `# ${writeInlineMarkdown(course.title)}`,
    ...(course.tagline ? [`*${writeInlineMarkdown(course.tagline)}*`] : []),
    ...(course.summary ? [writeInlineMarkdown(course.summary)] : []),
    ...modules.map((courseModule) => writeModuleMarkdown(courseModule, termNames))
  ].join('\n\n')}\n`;
}
