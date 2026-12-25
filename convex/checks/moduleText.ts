import { TERM_MARK } from '../lib/lessonMarks';
import { isTeachingBlock } from '../lib/quiz';
import { listCodeVersions } from '../lib/codeVersions';
import type { Block, ModulePack, ModuleQuizQuestion, Section } from '../lib/courseSchema';
import type { AuthoredCodeBlock, LinkTarget, PlacedBlock, QuizQuestion } from './types';
import type { ReadingField } from './types';
import type { RunnableCodeBlock, TextField, VideoTarget } from './types';

export { normalizeOutput } from '../lib/outputText';

const KEYS_OUTSIDE_PROSE = new Set([
  'code',
  'lang',
  'runnable',
  'expectedOutput',
  'youtubeId',
  'url',
  'conceptId',
  'conceptIds',
  'sectionId',
  'type',
  'kind',
  'id',
  'identifier',
  'symbol',
  'calls',
  'prints',
  'check',
  'from',
  'to'
]);

const BLOCKS_OUTSIDE_READING = new Set<Block['type']>(['h3', 'video', 'article']);

const MARKDOWN_LINK = /\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g;

const INLINE_CODE = /`[^`\n]*`/g;

const KEYS_OUTSIDE_READING = new Set([...KEYS_OUTSIDE_PROSE, 'title', 'rubric']);

const collectStringsOutside = (node: unknown, skippedKeys: Set<string>): string[] => {
  if (typeof node === 'string') return [node];
  if (Array.isArray(node)) return node.flatMap((entry) => collectStringsOutside(entry, skippedKeys));
  if (node === null || typeof node !== 'object') return [];
  return Object.entries(node)
    .filter(([key]) => !skippedKeys.has(key))
    .flatMap(([, entry]) => collectStringsOutside(entry, skippedKeys));
};

const collectProseStrings = (node: unknown): string[] => collectStringsOutside(node, KEYS_OUTSIDE_PROSE);

export function collectBlockProse(block: Block): string[] {
  return collectProseStrings(block);
}

export function listPlacedBlocks(pack: ModulePack): PlacedBlock[] {
  const placed: PlacedBlock[] = [];
  for (const section of pack.sections)
    for (const [index, block] of section.blocks.entries())
      placed.push({ position: placed.length, sectionId: section.id, where: `${section.id}/block ${index + 1}`, block });
  return placed;
}

export function listTeachingFields(pack: ModulePack): TextField[] {
  return listPlacedBlocks(pack)
    .filter((placed) => isTeachingBlock(placed.block))
    .flatMap((placed) => [
      ...collectProseStrings(placed.block).map((text) => ({ where: placed.where, text })),
      ...(placed.block.type === 'code' ? [{ where: placed.where, text: placed.block.code }] : [])
    ]);
}

function readQuizPlace(pack: ModulePack, question: ModuleQuizQuestion): string {
  return `${pack.id}/quiz ${question.id}`;
}

export function listReadingFields(pack: ModulePack): ReadingField[] {
  const lessonFields = listPlacedBlocks(pack)
    .filter((placed) => !BLOCKS_OUTSIDE_READING.has(placed.block.type))
    .flatMap((placed): ReadingField[] => {
      const { block, where } = placed;
      if (block.type === 'keyterms')
        return block.terms.flatMap((entry) => [
          { where, text: entry.term, isKeyTerm: true },
          { where, text: entry.def, isKeyTerm: false, isKeyTermDefinition: true }
        ]);
      return collectStringsOutside(block, KEYS_OUTSIDE_READING).map((text) => ({ where, text, isKeyTerm: false }));
    });
  const quizFields = listQuizFields(pack).map((field) => ({ ...field, isKeyTerm: false }));
  return [...lessonFields, ...quizFields];
}

function listQuizFields(pack: ModulePack): TextField[] {
  return (pack.quiz ?? []).flatMap((question) =>
    collectProseStrings(question).map((text) => ({ where: readQuizPlace(pack, question), text }))
  );
}

export function listSectionTextFields(section: Section): TextField[] {
  const fields: TextField[] = [{ where: `${section.id}/title`, text: section.title }];
  section.blocks.forEach((block, index) => {
    for (const text of collectProseStrings(block)) fields.push({ where: `${section.id}/block ${index + 1}`, text });
  });
  return fields;
}

export function listTextFields(pack: ModulePack): TextField[] {
  const fields: TextField[] = [
    { where: `${pack.id}/title`, text: pack.title },
    { where: `${pack.id}/kicker`, text: pack.kicker },
    { where: `${pack.id}/summary`, text: pack.summary }
  ];
  for (const term of pack.glossary ?? [])
    fields.push({ where: `${pack.id}/glossary ${term.id}`, text: `${term.term}: ${term.definition}` });
  for (const section of pack.sections) fields.push(...listSectionTextFields(section));
  return [...fields, ...listQuizFields(pack)];
}

export function listRunnableCodeBlocks(pack: ModulePack): RunnableCodeBlock[] {
  const blocks: RunnableCodeBlock[] = [];
  for (const section of pack.sections)
    for (const block of section.blocks) {
      if (block.type !== 'code') continue;
      const versions = listCodeVersions(block);
      for (const version of versions) {
        if (version.runnable === undefined) continue;
        blocks.push({
          position: blocks.length + 1,
          where: `${section.id}/${block.title ?? block.lang}${versions.length > 1 ? ` (${version.lang})` : ''}`,
          lang: version.runnable,
          code: version.code,
          expectedOutput: version.expectedOutput
        });
      }
    }
  return blocks;
}

export function listCodeBlocks(pack: ModulePack): AuthoredCodeBlock[] {
  const blocks: AuthoredCodeBlock[] = [];
  for (const section of pack.sections)
    for (const block of section.blocks) {
      if (block.type !== 'code') continue;
      for (const version of listCodeVersions(block)) {
        const position = blocks.length + 1;
        blocks.push({
          position,
          where: `${section.id}/${block.title ?? `code block ${position}`}`,
          lang: version.lang,
          code: version.code
        });
      }
    }
  return blocks;
}

export function listQuickChecks(pack: ModulePack): QuizQuestion[] {
  const questions: QuizQuestion[] = [];
  for (const section of pack.sections)
    for (const block of section.blocks) {
      if (block.type !== 'check') continue;
      questions.push({
        position: questions.length + 1,
        where: `${section.id}/quiz ${questions.length + 1}`,
        question: block.q,
        options: block.options,
        answer: block.answer,
        conceptId: block.conceptId
      });
    }
  return questions;
}

export function listFinalQuiz(pack: ModulePack): QuizQuestion[] {
  return (pack.quiz ?? []).map((question, index) => ({
    position: index + 1,
    where: readQuizPlace(pack, question),
    question: question.q,
    options: question.options,
    answer: question.answer,
    conceptId: question.conceptId
  }));
}

export function listQuizQuestions(pack: ModulePack): QuizQuestion[] {
  const quickChecks = listQuickChecks(pack);
  const finalQuiz = listFinalQuiz(pack);
  return [
    ...quickChecks,
    ...finalQuiz.map((question) => ({ ...question, position: quickChecks.length + question.position }))
  ];
}

export function listVideoTargets(pack: ModulePack): VideoTarget[] {
  const videos: VideoTarget[] = [];
  for (const section of pack.sections)
    for (const block of section.blocks) {
      if (block.type !== 'video') continue;
      videos.push({
        position: videos.length + 1,
        where: `${section.id}/video ${videos.length + 1}`,
        youtubeId: block.youtubeId,
        startSec: block.startSec,
        endSec: block.endSec
      });
    }
  return videos;
}

export function listLinkTargets(pack: ModulePack): LinkTarget[] {
  const links: LinkTarget[] = [];
  for (const section of pack.sections)
    section.blocks.forEach((block, index) => {
      if (block.type === 'article') links.push({ where: `${section.id}/block ${index + 1}`, url: block.url });
    });
  for (const field of listTextFields(pack))
    for (const match of stripInlineCode(field.text).matchAll(MARKDOWN_LINK))
      links.push({ where: field.where, url: match[2] });
  const seen = new Set<string>();
  return links.filter((link) => {
    if (seen.has(link.url)) return false;
    seen.add(link.url);
    return true;
  });
}

export function stripInlineCode(text: string): string {
  return text.replace(INLINE_CODE, ' ');
}

export function stripMarks(text: string): string {
  return text
    .replace(TERM_MARK, (_match, id: string, display?: string) => display ?? id)
    .replace(/\[\^[^\]\n]+\]/g, '')
    .replace(MARKDOWN_LINK, '$1')
    .replace(/[`*]/g, '');
}

export function countWords(text: string): number {
  return stripMarks(text)
    .split(/\s+/)
    .filter((word) => /[a-z0-9]/i.test(word)).length;
}

export function mentionsPhrase(text: string, phrase: string): boolean {
  const escaped = phrase
    .trim()
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\s+/g, '\\s+');
  if (escaped.length === 0) return false;
  return new RegExp(`\\b${escaped}(?:e?s)?\\b`, 'i').test(stripMarks(text));
}

export function collapseSpaces(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export function shorten(text: string, limit: number): string {
  const flat = collapseSpaces(text);
  return flat.length <= limit ? flat : `${flat.slice(0, limit - 1)}…`;
}

export function quoteText(text: string, limit: number): string {
  const escaped = JSON.stringify(text);
  return escaped.length <= limit ? escaped : `${escaped.slice(0, limit - 1)}…"`;
}
