import { shorten, stripMarks } from '../checks/moduleText';
import { replaceSection } from './editText';

import { listCodeVersions, normalizeLanguage } from '../lib/codeVersions';

import type { Block, CodeBlock, CodeVariant, ModulePack } from '../lib/courseSchema';
import type { CodeSampleFields, EditLocation, FixCodeSampleInput, FixQuizQuestionInput } from './types';
import type { OpenModule, PackEditBuild, QuizQuestionFields } from './types';

type QuestionBlock = Extract<Block, { type: 'check' }>;

interface PlacedBlock<Placed extends Block> {
  sectionId: string;
  index: number;
  block: Placed;
}

function listBlocksOfType<Placed extends Block>(pack: ModulePack, type: Placed['type']): PlacedBlock<Placed>[] {
  return pack.sections.flatMap((section) =>
    section.blocks.flatMap((block, index) =>
      block.type === type ? [{ sectionId: section.id, index, block: block as Placed }] : []
    )
  );
}

function replaceBlock(pack: ModulePack, placed: PlacedBlock<Block>, block: Block): ModulePack {
  const section = pack.sections.find((candidate) => candidate.id === placed.sectionId);
  if (!section) return pack;
  const blocks = section.blocks.map((candidate, index) => (index === placed.index ? block : candidate));
  return replaceSection(pack, { ...section, blocks });
}

function locateBlock(pack: ModulePack, placed: PlacedBlock<Block>): EditLocation {
  return { moduleId: pack.id, sectionId: placed.sectionId, blockIndex: placed.index };
}

function readCodeSampleFields(block: CodeBlock, versionIndex: number): CodeSampleFields {
  const version = listCodeVersions(block)[versionIndex] ?? block;
  return {
    lang: version.lang,
    code: version.code,
    expectedOutput: version.expectedOutput ?? null,
    note: block.note ?? null
  };
}

function findVersionIndex(block: CodeBlock, language: string | undefined): number {
  if (language === undefined) return 0;
  return listCodeVersions(block).findIndex(
    (version) => normalizeLanguage(version.lang) === normalizeLanguage(language)
  );
}

function replaceCodeVersion(block: CodeBlock, versionIndex: number, input: FixCodeSampleInput): CodeBlock {
  const version = listCodeVersions(block)[versionIndex];
  const fixedVersion: CodeVariant = {
    ...version,
    code: input.code,
    ...(input.expectedOutput === undefined ? {} : { expectedOutput: input.expectedOutput })
  };
  const note = input.note === undefined ? {} : { note: input.note };
  if (versionIndex === 0) return { ...block, ...fixedVersion, ...note };
  const variants = (block.variants ?? []).map((variant, index) =>
    index === versionIndex - 1 ? fixedVersion : variant
  );
  return { ...block, variants, ...note };
}

function listLanguages(block: CodeBlock): string {
  return listCodeVersions(block)
    .map((version) => version.lang)
    .join(', ');
}

function readQuizQuestionFields(block: QuestionBlock): QuizQuestionFields {
  return {
    question: stripMarks(block.q),
    options: block.options.map(stripMarks),
    answer: block.answer,
    explanation: stripMarks(block.explain)
  };
}

function describeCodeSamples(samples: PlacedBlock<CodeBlock>[]): string {
  if (samples.length === 0) return 'The open module has no code samples.';
  const lines = samples.map(
    (sample, index) =>
      `${index + 1}. ${sample.block.title ?? sample.block.lang} (${listLanguages(sample.block)}): ${shorten(sample.block.code, 60)}`
  );
  return `The open module's code samples:\n${lines.join('\n')}`;
}

function pickCodeSample(samples: PlacedBlock<CodeBlock>[], sample: number | undefined) {
  if (sample === undefined) return samples.length === 1 ? samples[0] : undefined;
  return samples[sample - 1];
}

export function fixCodeSample(open: OpenModule, input: FixCodeSampleInput): PackEditBuild {
  const samples = listBlocksOfType<CodeBlock>(open.pack, 'code');
  const placed = pickCodeSample(samples, input.sample);
  if (!placed)
    return { kind: 'refused', problem: `Name the code sample by its number. ${describeCodeSamples(samples)}` };
  const versionIndex = findVersionIndex(placed.block, input.language);
  if (versionIndex === -1)
    return {
      kind: 'refused',
      problem: `Code sample ${samples.indexOf(placed) + 1} has no ${input.language} version. It ships in ${listLanguages(placed.block)}.`
    };
  const fixed = replaceCodeVersion(placed.block, versionIndex, input);
  return {
    kind: 'built',
    pack: replaceBlock(open.pack, placed, fixed),
    change: {
      kind: 'code',
      where: `${open.pack.title} · code sample ${samples.indexOf(placed) + 1}`,
      location: locateBlock(open.pack, placed),
      before: readCodeSampleFields(placed.block, versionIndex),
      after: readCodeSampleFields(fixed, versionIndex)
    }
  };
}

function normalizeWording(text: string): string {
  return stripMarks(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function describeQuestions(questions: PlacedBlock<QuestionBlock>[]): string {
  if (questions.length === 0) return 'The open module has no quiz questions.';
  const lines = questions.map((question, index) => `${index + 1}. ${shorten(stripMarks(question.block.q), 80)}`);
  return `The open module's quiz:\n${lines.join('\n')}`;
}

export function fixQuizQuestion(open: OpenModule, input: FixQuizQuestionInput): PackEditBuild {
  const questions = listBlocksOfType<QuestionBlock>(open.pack, 'check');
  const placed = questions[input.question - 1];
  if (!placed)
    return { kind: 'refused', problem: `There is no question ${input.question}. ${describeQuestions(questions)}` };
  if (!normalizeWording(placed.block.q).includes(normalizeWording(input.currentWording)))
    return {
      kind: 'refused',
      problem: `Question ${input.question} does not start with "${input.currentWording}". ${describeQuestions(questions)}`
    };
  if (input.correctOption > input.options.length)
    return {
      kind: 'refused',
      problem: `correctOption is ${input.correctOption}, but there are ${input.options.length} options.`
    };
  const fixed: QuestionBlock = {
    ...placed.block,
    q: input.prompt,
    options: input.options,
    answer: input.correctOption - 1,
    explain: input.explanation
  };
  return {
    kind: 'built',
    pack: replaceBlock(open.pack, placed, fixed),
    change: {
      kind: 'quiz',
      where: `${open.pack.title} · quiz question ${input.question}`,
      location: locateBlock(open.pack, placed),
      before: readQuizQuestionFields(placed.block),
      after: readQuizQuestionFields(fixed)
    }
  };
}
