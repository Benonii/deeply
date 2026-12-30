import type { ModulePack } from './courseSchema';

export const FEWEST_QUIZ_QUESTIONS = 2;

const QUIZ_LENGTH_RANGE = { fewest: 3, most: 5 };

export function lintQuizList(pack: ModulePack): string[] {
  const sectionIds = new Set(pack.sections.map((section) => section.id));
  const seen = new Set<string>();
  const errors: string[] = [];
  for (const question of pack.quiz ?? []) {
    const place = `${pack.id}/quiz ${question.id}`;
    if (seen.has(question.id)) errors.push(`${place}: two quiz questions share this id`);
    seen.add(question.id);
    if (!sectionIds.has(question.sectionId)) errors.push(`${place}: no section has the id ${question.sectionId}`);
    if (question.answer >= question.options.length) errors.push(`${place}: answer out of range`);
  }
  return errors;
}

const QUESTION_SHAPE =
  '{ "id": "short-name", "sectionId": "the section that teaches the answer", "q": "...", "options": ["...", "...", "..."], "answer": 0, "explain": "...", "conceptId": "..." }';

export function describeQuizLength(size?: 'brief' | null): string {
  const { fewest, most } = QUIZ_LENGTH_RANGE;
  return size === 'brief' ? `exactly ${FEWEST_QUIZ_QUESTIONS} questions` : `${fewest} to ${most} questions`;
}

export function lintQuizLength(pack: ModulePack, size?: 'brief' | null): string[] {
  const count = pack.quiz?.length;
  if (count === undefined)
    return [
      `the module has no quiz list. Add "quiz" next to "sections" with ${describeQuizLength(size)} that no quick check asks. One question looks like ${QUESTION_SHAPE}`
    ];
  if (size === 'brief')
    return count === FEWEST_QUIZ_QUESTIONS
      ? []
      : [`the quiz of a brief has exactly ${FEWEST_QUIZ_QUESTIONS} questions, this one has ${count}`];
  const { fewest, most } = QUIZ_LENGTH_RANGE;
  return count >= fewest && count <= most ? [] : [`a quiz has ${fewest} to ${most} questions, this one has ${count}`];
}
