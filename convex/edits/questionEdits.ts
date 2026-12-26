import { shorten, stripMarks } from '../checks/moduleText';
import { listBlocksOfType, locateBlock, replaceBlock } from './blockEdits';

import type { Block, ModulePack, ModuleQuizQuestion } from '../lib/courseSchema';
import type { EditableQuestion, FixQuizQuestionInput, OpenModule, PackEditBuild } from './types';
import type { QuestionFields, QuestionPlace, QuizQuestionFields } from './types';

type QuestionBlock = Extract<Block, { type: 'check' }>;

const PLACE_NAMES: Record<QuestionPlace, string> = { lesson: 'quick check', quiz: 'quiz question' };

function listLessonQuestions(pack: ModulePack): EditableQuestion[] {
  return listBlocksOfType<QuestionBlock>(pack, 'check').map((placed, index) => ({
    place: 'lesson',
    position: index + 1,
    fields: placed.block,
    location: locateBlock(pack, placed),
    replace: (fields) => replaceBlock(pack, placed, { ...placed.block, ...fields })
  }));
}

function listQuizListQuestions(pack: ModulePack): EditableQuestion[] {
  const replaceQuestion = (replaced: ModuleQuizQuestion, fields: QuestionFields): ModulePack => ({
    ...pack,
    quiz: pack.quiz?.map((question) => (question === replaced ? { ...question, ...fields } : question))
  });
  return (pack.quiz ?? []).map((question, index) => ({
    place: 'quiz',
    position: index + 1,
    fields: question,
    location: { moduleId: pack.id, sectionId: question.sectionId, blockIndex: null, isInQuiz: true },
    replace: (fields) => replaceQuestion(question, fields)
  }));
}

function listEditableQuestions(pack: ModulePack, place: QuestionPlace | undefined): EditableQuestion[] {
  const questions = [...listLessonQuestions(pack), ...listQuizListQuestions(pack)];
  if (place === undefined || !pack.quiz) return questions;
  return questions.filter((question) => question.place === place);
}

function nameQuestion(pack: ModulePack, { place, position }: Pick<EditableQuestion, 'place' | 'position'>): string {
  return `${pack.quiz ? PLACE_NAMES[place] : PLACE_NAMES.quiz} ${position}`;
}

function describeQuestions(pack: ModulePack): string {
  const questions = listEditableQuestions(pack, undefined);
  if (questions.length === 0) return 'The open module has no quiz questions.';
  const describeList = (place: QuestionPlace) =>
    questions
      .filter((question) => question.place === place)
      .map((question) => `${question.position}. ${shorten(stripMarks(question.fields.q), 80)}`)
      .join('\n');
  if (!pack.quiz) return `The open module's quiz:\n${describeList('lesson')}`;
  return `The quick checks in the open module's lesson (place "lesson"):\n${describeList('lesson')}\nIts module quiz (place "quiz"):\n${describeList('quiz')}`;
}

function normalizeWording(text: string): string {
  return stripMarks(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function readQuizQuestionFields({ q, options, answer, explain }: QuestionFields): QuizQuestionFields {
  return {
    question: stripMarks(q),
    options: options.map(stripMarks),
    answer,
    explanation: stripMarks(explain)
  };
}

function refuse(problem: string): PackEditBuild {
  return { kind: 'refused', problem };
}

export function fixQuizQuestion({ pack }: OpenModule, input: FixQuizQuestionInput): PackEditBuild {
  const numbered = listEditableQuestions(pack, input.place).filter((question) => question.position === input.question);
  if (numbered.length === 0) return refuse(`There is no question ${input.question}. ${describeQuestions(pack)}`);
  const quotedWording = normalizeWording(input.currentWording);
  const [chosen, ...others] = numbered.filter((question) =>
    normalizeWording(question.fields.q).includes(quotedWording)
  );
  if (!chosen)
    return refuse(
      `Question ${input.question} does not start with "${input.currentWording}". ${describeQuestions(pack)}`
    );
  if (others.length > 0)
    return refuse(
      `Quick check ${input.question} and quiz question ${input.question} both say "${input.currentWording}". Set place to "lesson" or "quiz".`
    );
  if (input.correctOption > input.options.length)
    return refuse(`correctOption is ${input.correctOption}, but there are ${input.options.length} options.`);
  const fixed: QuestionFields = {
    q: input.prompt,
    options: input.options,
    answer: input.correctOption - 1,
    explain: input.explanation
  };
  return {
    kind: 'built',
    pack: chosen.replace(fixed),
    change: {
      kind: 'quiz',
      where: `${pack.title} · ${nameQuestion(pack, chosen)}`,
      location: chosen.location,
      before: readQuizQuestionFields(chosen.fields),
      after: readQuizQuestionFields(fixed)
    }
  };
}
