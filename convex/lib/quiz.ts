import type { ModulePack } from './courseSchema';
import type { ConceptScore, QuizAttemptAnswer, QuizChoice } from './types';
import type { QuizQuestion, QuizScoring } from './types';

const OPTION_LETTERS = 'ABCDE';

export function listModuleQuestions(pack: ModulePack): QuizQuestion[] {
  return pack.sections.flatMap((section) =>
    section.blocks.flatMap((block, index) => {
      if (block.type !== 'check') return [];
      return [
        {
          id: `${pack.id}/${section.id}/${index}`,
          sectionId: section.id,
          sectionTitle: section.title,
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

export function readQuizSubjectId(questionId: string): string {
  return `check:${questionId}`;
}

export function readOptionLetter(index: number): string {
  return OPTION_LETTERS[index] ?? '?';
}

function findChoiceProblem(questions: QuizQuestion[], choices: QuizChoice[]): string | null {
  if (questions.length === 0) return 'This module has no quiz questions.';
  if (choices.length !== questions.length) return 'Answer every question before you submit.';
  const answered = new Set(choices.map((choice) => choice.questionId));
  if (answered.size !== choices.length) return 'Each question takes one answer.';
  const byId = new Map(questions.map((question) => [question.id, question]));
  for (const choice of choices) {
    const question = byId.get(choice.questionId);
    if (!question) return 'That quiz has changed. Reopen it and try again.';
    if (!Number.isInteger(choice.choice) || choice.choice < 0 || choice.choice >= question.options.length)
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

export function scoreQuizAnswers(questions: QuizQuestion[], choices: QuizChoice[]): QuizScoring {
  const problem = findChoiceProblem(questions, choices);
  if (problem) return { kind: 'rejected', problem };
  const choiceById = new Map(choices.map((choice) => [choice.questionId, choice.choice]));
  const answers = questions.map((question) => {
    const choice = choiceById.get(question.id) ?? -1;
    return { questionId: question.id, conceptId: question.conceptId, choice, isCorrect: choice === question.answer };
  });
  const scoreByConcept: Record<string, ConceptScore> = {};
  for (const answer of answers) addToScore(scoreByConcept, answer);
  const correct = answers.filter((answer) => answer.isCorrect).length;
  return { kind: 'scored', answers, scoreByConcept, correct, total: answers.length };
}
