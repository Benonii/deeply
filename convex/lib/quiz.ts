import type { Block, ModulePack, Section } from './courseSchema';
import type { ConceptScore, QuizAttemptAnswer, QuizChoice } from './types';
import type { QuizQuestion, QuizResult, QuizScoring } from './types';
import type { CompletedQuizAttempt } from './types';

const OPTION_LETTERS = 'ABCDE';

const QUIZ_SECTION = { id: 'module quiz', title: 'Module quiz' };

const BLOCKS_AFTER_TEACHING = new Set<Block['type']>(['check', 'explainback']);

export function isTeachingBlock(block: Block): boolean {
  return !BLOCKS_AFTER_TEACHING.has(block.type);
}

function findTeachingSection(pack: ModulePack, holder: Section, conceptId: string | undefined): Section {
  if (conceptId === undefined) return holder;
  return pack.sections.find((section) => section.conceptIds?.includes(conceptId)) ?? holder;
}

function listCheckQuestions(pack: ModulePack): QuizQuestion[] {
  return pack.sections.flatMap((section) =>
    section.blocks.flatMap((block, index) => {
      if (block.type !== 'check') return [];
      const teachingSection = findTeachingSection(pack, section, block.conceptId);
      return [
        {
          id: `${pack.id}/${section.id}/${index}`,
          sectionId: teachingSection.id,
          sectionTitle: teachingSection.title,
          conceptId: block.conceptId ?? '',
          question: block.q,
          options: block.options,
          answer: block.answer,
          explain: block.explain
        }
      ];
    })
  );
}

function listQuizListQuestions(pack: ModulePack): QuizQuestion[] {
  return (pack.quiz ?? []).map((question) => ({
    id: `${pack.id}/${question.id}`,
    sectionId: question.sectionId,
    sectionTitle: pack.sections.find((section) => section.id === question.sectionId)?.title ?? '',
    conceptId: question.conceptId ?? '',
    question: question.q,
    options: question.options,
    answer: question.answer,
    explain: question.explain
  }));
}

export function listModuleQuestions(pack: ModulePack): QuizQuestion[] {
  return pack.quiz ? listQuizListQuestions(pack) : listCheckQuestions(pack);
}

export function listEveryQuestion(pack: ModulePack): QuizQuestion[] {
  return [...listCheckQuestions(pack), ...listQuizListQuestions(pack)];
}

export function listAttemptedQuestions(pack: ModulePack, choices: Record<string, number>): QuizQuestion[] {
  const questions = listModuleQuestions(pack);
  const isCurrentQuiz = questions.some((question) => choices[question.id] !== undefined);
  return isCurrentQuiz ? questions : listCheckQuestions(pack);
}

export function listSectionsWithQuiz(pack: ModulePack): Section[] {
  if (!pack.quiz) return pack.sections;
  const blocks = pack.quiz.map(({ q, options, answer, explain, conceptId }) => ({
    type: 'check' as const,
    q,
    options,
    answer,
    explain,
    conceptId
  }));
  return [...pack.sections, { ...QUIZ_SECTION, blocks }];
}

export function readLatestQuizResults(attempts: CompletedQuizAttempt[]): QuizResult[] {
  const latestByModule = new Map<string, QuizResult>();
  for (const attempt of attempts) {
    if (attempt.answers.length === 0) continue;
    const latest = latestByModule.get(attempt.moduleId);
    if (latest && latest.completedAt >= attempt.completedAt) continue;
    const correct = attempt.answers.filter((answer) => answer.isCorrect).length;
    const quizResult = {
      moduleId: attempt.moduleId,
      correct,
      total: attempt.answers.length,
      completedAt: attempt.completedAt,
      answers: attempt.answers
    };
    latestByModule.set(attempt.moduleId, quizResult);
  }
  return [...latestByModule.values()];
}

export function readQuizSubjectId(questionId: string): string {
  return `check:${questionId}`;
}

export function readQuizDraftId(questionId: string): string {
  return `quiz:${questionId}`;
}

export function readOptionLetter(index: number): string {
  return OPTION_LETTERS[index] ?? '?';
}

function findChoiceProblem(questions: QuizQuestion[], choices: QuizChoice[]): string | null {
  if (questions.length === 0) return 'This module has no quiz questions.';
  const byId = new Map(questions.map((question) => [question.id, question]));
  if (choices.some((choice) => !byId.has(choice.questionId))) return 'That quiz has changed. Reopen it and try again.';
  if (choices.length !== questions.length) return 'Answer every question before you submit.';
  const answered = new Set(choices.map((choice) => choice.questionId));
  if (answered.size !== choices.length) return 'Each question takes one answer.';
  for (const choice of choices) {
    const optionCount = byId.get(choice.questionId)?.options.length ?? 0;
    if (!Number.isInteger(choice.choice) || choice.choice < 0 || choice.choice >= optionCount)
      return 'One of those answers is not an option.';
  }
  return null;
}

function addToScore(scores: Record<string, ConceptScore>, answer: QuizAttemptAnswer) {
  if (!answer.conceptId) return;
  const current = scores[answer.conceptId] ?? { correct: 0, total: 0 };
  scores[answer.conceptId] = {
    correct: current.correct + (answer.isCorrect ? 1 : 0),
    total: current.total + 1
  };
}

export function sumConceptScores(answers: QuizAttemptAnswer[]): Record<string, ConceptScore> {
  const scoreByConcept: Record<string, ConceptScore> = {};
  for (const answer of answers) addToScore(scoreByConcept, answer);
  return scoreByConcept;
}

export function scoreQuizAnswers(questions: QuizQuestion[], choices: QuizChoice[]): QuizScoring {
  const problem = findChoiceProblem(questions, choices);
  if (problem) return { kind: 'rejected', problem };
  const choiceById = new Map(choices.map((choice) => [choice.questionId, choice.choice]));
  const answers = questions.map((question) => {
    const choice = choiceById.get(question.id) ?? -1;
    return { questionId: question.id, conceptId: question.conceptId, choice, isCorrect: choice === question.answer };
  });
  const correct = answers.filter((answer) => answer.isCorrect).length;
  return { kind: 'scored', answers, scoreByConcept: sumConceptScores(answers), correct, total: answers.length };
}
