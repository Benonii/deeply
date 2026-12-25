import { readMovedSubjectId } from '../lib/checkIdMoves';

import type { Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';
import type { AnswerMoveCounts } from '../lib/types';

interface AnswerMove {
  ownerId?: string;
  learnerCourseId: string;
  moves: Map<string, string>;
  shouldWrite: boolean;
}

type SubjectRowId = Id<'quickCheckAnswers'> | Id<'conceptActivity'>;

interface SubjectRow<RowId extends SubjectRowId> {
  _id: RowId;
  owner: string;
  subjectId: string;
  updatedAt: number;
}

async function moveSubjectRows<RowId extends SubjectRowId>(
  context: MutationCtx,
  rows: SubjectRow<RowId>[],
  move: AnswerMove,
  writeSubject: (rowId: RowId, subjectId: string) => Promise<void>
): Promise<{ moved: number; duplicatesRemoved: number }> {
  let moved = 0;
  let duplicatesRemoved = 0;
  for (const row of rows) {
    const subjectId = readMovedSubjectId(move.moves, row.subjectId);
    if (subjectId === null) continue;
    moved += 1;
    const existing = rows.find((other) => other.owner === row.owner && other.subjectId === subjectId);
    if (existing) duplicatesRemoved += 1;
    if (!move.shouldWrite) continue;
    if (existing && existing.updatedAt >= row.updatedAt) {
      await context.db.delete(row._id);
      continue;
    }
    if (existing) await context.db.delete(existing._id);
    await writeSubject(row._id, subjectId);
  }
  return { moved, duplicatesRemoved };
}

function readQuickCheckRows(context: MutationCtx, { ownerId, learnerCourseId }: AnswerMove) {
  if (ownerId === undefined) return context.db.query('quickCheckAnswers').collect();
  return context.db
    .query('quickCheckAnswers')
    .withIndex('by_user', (indexRange) => indexRange.eq('userId', ownerId).eq('courseId', learnerCourseId))
    .collect();
}

function readActivityRows(context: MutationCtx, { ownerId, learnerCourseId }: AnswerMove) {
  if (ownerId === undefined) return context.db.query('conceptActivity').collect();
  return context.db
    .query('conceptActivity')
    .withIndex('by_user', (indexRange) => indexRange.eq('userId', ownerId).eq('courseId', learnerCourseId))
    .collect();
}

async function moveQuickCheckAnswers(context: MutationCtx, move: AnswerMove) {
  const rows = (await readQuickCheckRows(context, move))
    .filter((row) => row.courseId === move.learnerCourseId)
    .map((row) => ({ _id: row._id, owner: row.userId, subjectId: row.checkId, updatedAt: row.updatedAt }));
  return moveSubjectRows(context, rows, move, (rowId, checkId) => context.db.patch(rowId, { checkId }));
}

async function moveConceptActivity(context: MutationCtx, move: AnswerMove) {
  const rows = (await readActivityRows(context, move))
    .filter((row) => row.courseId === move.learnerCourseId)
    .map((row) => ({
      _id: row._id,
      owner: row.userId ?? row.deviceId,
      subjectId: row.subjectId,
      updatedAt: row.updatedAt
    }));
  return moveSubjectRows(context, rows, move, (rowId, subjectId) => context.db.patch(rowId, { subjectId }));
}

async function moveQuizAttemptAnswers(context: MutationCtx, move: AnswerMove): Promise<number> {
  const attempts = await context.db
    .query('quizAttempts')
    .withIndex('by_course_module', (indexRange) => indexRange.eq('courseId', move.learnerCourseId))
    .collect();
  let moved = 0;
  for (const attempt of attempts) {
    const answers = attempt.answers.map((answer) => ({
      ...answer,
      questionId: readMovedSubjectId(move.moves, answer.questionId) ?? answer.questionId
    }));
    if (answers.every((answer, index) => answer.questionId === attempt.answers[index].questionId)) continue;
    moved += 1;
    if (move.shouldWrite) await context.db.patch(attempt._id, { answers });
  }
  return moved;
}

export async function moveSavedCheckAnswers(context: MutationCtx, move: AnswerMove): Promise<AnswerMoveCounts> {
  if (move.moves.size === 0) return { quickCheckAnswers: 0, conceptActivity: 0, quizAttempts: 0, duplicatesRemoved: 0 };
  const answers = await moveQuickCheckAnswers(context, move);
  const activity = await moveConceptActivity(context, move);
  const quizAttempts = await moveQuizAttemptAnswers(context, move);
  return {
    quickCheckAnswers: answers.moved,
    conceptActivity: activity.moved,
    quizAttempts,
    duplicatesRemoved: answers.duplicatesRemoved + activity.duplicatesRemoved
  };
}
