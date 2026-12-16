import { writeBlockMarkdown, writeInlineMarkdown, writeKeyTermsMarkdown } from './blockMarkdown';

import type { ModulePack } from './courseSchema';
import type { CourseMarkdownSource, CourseModuleStatus, ModuleMarkdownSource } from './types';

const SKIP_REASONS: Record<CourseModuleStatus, string> = {
  pending: 'it is not written yet',
  writing: 'it is still being written',
  failed: 'it failed to generate',
  ready: 'it has no content'
};

const UNVERIFIED_NOTE = '> **Unverified.** Some checks on this module did not pass before it was published.';

function writePackMarkdown(pack: ModulePack): string[] {
  const sections = pack.sections.flatMap((section) => [
    `### ${writeInlineMarkdown(section.title)}`,
    ...section.blocks.map(writeBlockMarkdown)
  ]);
  if (!pack.glossary?.length) return sections;
  const glossaryTerms = pack.glossary.map((glossaryTerm) => ({
    term: glossaryTerm.term,
    def: glossaryTerm.definition
  }));
  return [...sections, '### Glossary', writeKeyTermsMarkdown(glossaryTerms)];
}

function writeModuleBody(courseModule: ModuleMarkdownSource): string[] {
  if (courseModule.status !== 'ready' || !courseModule.pack)
    return [`*Skipped: ${SKIP_REASONS[courseModule.status]}.*`];
  return [...(courseModule.isUnverified ? [UNVERIFIED_NOTE] : []), ...writePackMarkdown(courseModule.pack)];
}

export function writeModuleMarkdown(courseModule: ModuleMarkdownSource): string {
  return [
    `## Module ${courseModule.n}: ${writeInlineMarkdown(courseModule.title)}`,
    ...(courseModule.summary ? [writeInlineMarkdown(courseModule.summary)] : []),
    ...writeModuleBody(courseModule)
  ].join('\n\n');
}

export function writeCourseMarkdown(course: CourseMarkdownSource): string {
  const modules = [...course.modules].sort((first, second) => first.n - second.n);
  return `${[
    `# ${writeInlineMarkdown(course.title)}`,
    ...(course.tagline ? [`*${writeInlineMarkdown(course.tagline)}*`] : []),
    ...(course.summary ? [writeInlineMarkdown(course.summary)] : []),
    ...modules.map(writeModuleMarkdown)
  ].join('\n\n')}\n`;
}
