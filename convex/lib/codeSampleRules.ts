import { listCodeVersions, normalizeLanguage } from './codeVersions';

import type { ConceptMap, ModulePlan } from './conceptMapSchema';
import type { CodeBlock, ModulePack, Section } from './courseSchema';
import type { CodeSampleRulesInput } from './types';

export const DEFAULT_SAMPLE_LANGUAGES = ['python', 'typescript'];

export const PRODUCTION_SECTION_TITLE = 'In production';

const PRODUCTION_MENTION = /in production/i;

function isCodeSample(block: CodeBlock): boolean {
  return listCodeVersions(block).some((version) => version.runnable !== undefined);
}

function listSampleBlocks(pack: ModulePack): CodeBlock[] {
  return pack.sections.flatMap((section) =>
    section.blocks.filter((block): block is CodeBlock => block.type === 'code' && isCodeSample(block))
  );
}

export function hasCodeSamples(pack: ModulePack): boolean {
  return listSampleBlocks(pack).length > 0;
}

export function isLastModule(map: ConceptMap, plan: ModulePlan): boolean {
  return map.modules.every((candidate) => candidate.order <= plan.order);
}

function describeSample(pack: ModulePack, block: CodeBlock): string {
  return `module ${pack.id}: code sample "${block.title ?? block.lang}"`;
}

function lintSampleLanguages(pack: ModulePack, block: CodeBlock): string[] {
  const languages = listCodeVersions(block).map((version) => normalizeLanguage(version.lang));
  const errors: string[] = [];
  const repeated = languages.filter((language, index) => languages.indexOf(language) !== index);
  if (repeated.length > 0) errors.push(`${describeSample(pack, block)} has two ${repeated[0]} versions`);
  const unchecked = listCodeVersions(block).filter(
    (version) => DEFAULT_SAMPLE_LANGUAGES.includes(normalizeLanguage(version.lang)) && version.runnable === undefined
  );
  for (const version of unchecked)
    errors.push(
      `${describeSample(pack, block)}: the ${normalizeLanguage(version.lang)} version has no runnable, so nothing checks that it runs; set runnable to "${normalizeLanguage(version.lang)}"`
    );
  const missing = DEFAULT_SAMPLE_LANGUAGES.filter((language) => !languages.includes(language));
  if (missing.length > 0)
    errors.push(
      `${describeSample(pack, block)} ships in ${languages.join(', ')} only; add a ${missing.join(' and a ')} version under variants`
    );
  return errors;
}

function lintFirstSampleNote(pack: ModulePack, firstSample: CodeBlock | undefined): string[] {
  if (firstSample === undefined || PRODUCTION_MENTION.test(firstSample.note ?? '')) return [];
  return [
    `${describeSample(pack, firstSample)} is the course's first, so its note must say it is a simplified version and that the closing "${PRODUCTION_SECTION_TITLE}" section shows the real thing`
  ];
}

function isProductionSection(section: Section): boolean {
  return section.title.trim().toLowerCase() === PRODUCTION_SECTION_TITLE.toLowerCase();
}

function lintProductionSection(pack: ModulePack): string[] {
  const closing = pack.sections.at(-1);
  const place = `module ${pack.id}`;
  if (closing === undefined || !isProductionSection(closing))
    return [
      `${place} is the last module of a course with code samples, so its last section must be titled "${PRODUCTION_SECTION_TITLE}"`
    ];
  const blockTypes = new Set(closing.blocks.map((block) => block.type));
  const errors: string[] = [];
  if (!blockTypes.has('code'))
    errors.push(`${place}: the "${PRODUCTION_SECTION_TITLE}" section needs a code block with the production version`);
  if (!blockTypes.has('compare'))
    errors.push(
      `${place}: the "${PRODUCTION_SECTION_TITLE}" section needs a compare block that names each gap between the course's version and production`
    );
  return errors;
}

export function lintCodeSamples({ pack, earlierPacks, isClosingModule }: CodeSampleRulesInput): string[] {
  const samples = listSampleBlocks(pack);
  const errors = samples.flatMap((block) => lintSampleLanguages(pack, block));
  const hasEarlierSamples = earlierPacks.some(hasCodeSamples);
  if (!hasEarlierSamples) errors.push(...lintFirstSampleNote(pack, samples[0]));
  if (isClosingModule && (hasEarlierSamples || samples.length > 0)) errors.push(...lintProductionSection(pack));
  return errors;
}
