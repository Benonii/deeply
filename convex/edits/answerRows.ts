import { listBlockMoves } from '../lib/checkIdMoves';
import { ModulePack } from '../lib/courseSchema';
import { readQuizDraftId, readQuizSubjectId, sumConceptScores } from '../lib/quiz';
import { moveSavedCheckAnswers } from './answerMoves';
import { listChangedQuestionIds } from './answers';

import type { MutationCtx } from '../_generated/server';

interface ChangedModule {
  ownerId: string;
  learnerCourseId: string;
  before: unknown;
  after: unknown;
}

async function deleteQuickCheckAnswers(context: MutationCtx, change: ChangedModule, questionIds: string[]) {
  const checkIds = questionIds.flatMap((questionId) => [readQuizSubjectId(questionId), readQuizDraftId(questionId)]);
  for (const checkId of checkIds) {
    const rows = await context.db
      .query('quickCheckAnswers')
      .withIndex('by_user', (indexRange) =>
        indexRange.eq('userId', change.ownerId).eq('courseId', change.learnerCourseId).eq('checkId', checkId)
      )
      .collect();
    for (const row of rows) await context.db.delete(row._id);
  }
}

async function dropQuizAnswers(context: MutationCtx, change: ChangedModule, moduleId: string, questionIds: string[]) {
  const dropped = new Set(questionIds);
  const attempts = await context.db
    .query('quizAttempts')
    .withIndex('by_course_module', (indexRange) =>
      indexRange.eq('courseId', change.learnerCourseId).eq('moduleId', moduleId)
    )
    .collect();
  for (const attempt of attempts) {
    const answers = attempt.answers.filter((answer) => !dropped.has(answer.questionId));
    if (answers.length === attempt.answers.length) continue;
    await context.db.patch(attempt._id, { answers, scoreByConcept: sumConceptScores(answers) });
  }
}

export async function matchSavedAnswers(context: MutationCtx, change: ChangedModule): Promise<void> {
  const before = ModulePack.safeParse(change.before);
  const after = ModulePack.safeParse(change.after);
  if (!before.success || !after.success) return;
  const moves = listBlockMoves(before.data, after.data);
  const questionIds = listChangedQuestionIds(before.data, after.data).filter((questionId) => !moves.has(questionId));
  if (questionIds.length > 0) {
    await deleteQuickCheckAnswers(context, change, questionIds);
    await dropQuizAnswers(context, change, before.data.id, questionIds);
  }
  const { ownerId, learnerCourseId } = change;
  await moveSavedCheckAnswers(context, { ownerId, learnerCourseId, moves, shouldWrite: true });
}
