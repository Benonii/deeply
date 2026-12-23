import { readCourseBySlug } from '../chatCourses';
import { scheduleCourseIndex } from '../courseSearch/indexing';
import { readGeneratedLearnerCourseId, saveCourseModuleProgress } from '../lib/courseCards';
import { ModulePack } from '../lib/courseSchema';
import { decidePackReplacement } from '../lib/modulePackReplacement';
import { readGeneratedCourseSlug, readStoredMap } from '../player/courseSource';
import { dropChangedAnswers } from './answerRows';
import { decideUndo, hashPack, pushPreviousPack } from './history';

import type { Doc } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import type { PackReplacement } from '../lib/types';
import type { CourseEditView, EditTarget, SaveEditInput, SaveEditResult } from './types';
import type { StoredModule, UndoDecision, UndoEditResult } from './types';

const CHANGED_WHILE_CHECKING = 'The module changed while the edit was being checked. Read it again and retry.';

const MISSING_MODULE_NOTE = 'That module is no longer in the course.';

const MISSING_MODULE: UndoDecision = { kind: 'blocked', note: MISSING_MODULE_NOTE };

function toStoredModule(row: Doc<'courseModules'>): StoredModule[] {
  if (row.status !== 'ready') return [];
  const parsed = ModulePack.safeParse(row.pack);
  return parsed.success ? [{ moduleNumber: row.n, pack: parsed.data, packHash: hashPack(row.pack) }] : [];
}

export async function readEditTarget(
  context: QueryCtx,
  ownerId: string,
  learnerCourseId: string
): Promise<EditTarget | null> {
  const slug = readGeneratedCourseSlug(learnerCourseId);
  const course = slug ? await readCourseBySlug(context, slug) : null;
  if (!course || course.ownerId !== ownerId) return null;
  const map = await readStoredMap(context, course._id);
  if (!map) return null;
  const rows = await context.db
    .query('courseModules')
    .withIndex('by_course', (indexRange) => indexRange.eq('courseId', course._id))
    .collect();
  const modules = rows.sort((left, right) => left.n - right.n).flatMap(toStoredModule);
  return { courseId: course._id, map, modules };
}

function describeReplacementProblem(replacement: PackReplacement): string {
  if (replacement.status === 'invalidPack') return `The edited module is not valid: ${replacement.problems.join('; ')}`;
  if (replacement.status === 'moduleNotReady') return 'That module is not ready yet, so it cannot be edited.';
  return 'That module is not in this course.';
}

export async function saveCourseEdit(context: MutationCtx, edit: SaveEditInput): Promise<SaveEditResult> {
  const course = await context.db.get(edit.courseId);
  if (course?.ownerId !== edit.ownerId) return { kind: 'refused', problem: 'Only the course owner can edit it.' };
  const stored = await context.db
    .query('courseModules')
    .withIndex('by_course', (indexRange) => indexRange.eq('courseId', edit.courseId).eq('n', edit.moduleNumber))
    .unique();
  const replacement = decidePackReplacement(stored, edit.pack);
  if (!stored || replacement.status !== 'replace')
    return { kind: 'refused', problem: describeReplacementProblem(replacement) };
  if (hashPack(stored.pack) !== edit.basePackHash) return { kind: 'refused', problem: CHANGED_WHILE_CHECKING };
  const previousPacks = pushPreviousPack(stored.previousPacks ?? [], stored.pack);
  await context.db.patch(stored._id, { pack: edit.pack, previousPacks });
  await saveCourseModuleProgress(context, course._id);
  const editId = await context.db.insert('courseEdits', {
    courseId: edit.courseId,
    moduleId: edit.pack.id,
    tool: edit.tool,
    reason: edit.reason,
    createdAt: Date.now(),
    status: 'saved',
    packHash: hashPack(edit.pack)
  });
  const learnerCourseId = readGeneratedLearnerCourseId(course.slug);
  await dropChangedAnswers(context, { ownerId: edit.ownerId, learnerCourseId, before: stored.pack, after: edit.pack });
  await scheduleCourseIndex(context, course._id);
  return { kind: 'saved', editId };
}

async function readOwnedEdit(context: QueryCtx, ownerId: string, editId: string) {
  const id = context.db.normalizeId('courseEdits', editId);
  const edit = id ? await context.db.get(id) : null;
  const course = edit ? await context.db.get(edit.courseId) : null;
  if (!edit || !course || course.ownerId !== ownerId) return null;
  return { edit, course };
}

async function readEditModule(context: QueryCtx, edit: Doc<'courseEdits'>) {
  const rows = await context.db
    .query('courseModules')
    .withIndex('by_course', (indexRange) => indexRange.eq('courseId', edit.courseId))
    .collect();
  return rows.find((row) => ModulePack.safeParse(row.pack).data?.id === edit.moduleId) ?? null;
}

async function hasNewerSavedEdit(context: QueryCtx, edit: Doc<'courseEdits'>): Promise<boolean> {
  const rows = await context.db
    .query('courseEdits')
    .withIndex('by_course_module', (indexRange) =>
      indexRange.eq('courseId', edit.courseId).eq('moduleId', edit.moduleId)
    )
    .collect();
  return rows.some((row) => row._creationTime > edit._creationTime && row.status === 'saved');
}

async function readUndoDecision(context: QueryCtx, edit: Doc<'courseEdits'>, row: Doc<'courseModules'>) {
  return decideUndo({
    status: edit.status,
    packHash: edit.packHash,
    currentPackHash: hashPack(row.pack),
    hasNewerSavedEdit: await hasNewerSavedEdit(context, edit),
    previousPackCount: row.previousPacks?.length ?? 0
  });
}

export async function readCourseEditView(
  context: QueryCtx,
  ownerId: string,
  editId: string
): Promise<CourseEditView | null> {
  const owned = await readOwnedEdit(context, ownerId, editId);
  if (!owned) return null;
  const row = await readEditModule(context, owned.edit);
  const decision = row ? await readUndoDecision(context, owned.edit, row) : MISSING_MODULE;
  return { status: owned.edit.status, undo: decision };
}

async function restorePreviousPack(context: MutationCtx, row: Doc<'courseModules'>) {
  const [previousPack, ...olderPacks] = row.previousPacks ?? [];
  await context.db.patch(row._id, { pack: previousPack, previousPacks: olderPacks });
  return previousPack;
}

export async function undoCourseEdit(context: MutationCtx, ownerId: string, editId: string): Promise<UndoEditResult> {
  const owned = await readOwnedEdit(context, ownerId, editId);
  if (!owned) return { kind: 'refused', note: 'That edit is not one of yours.' };
  const { edit, course } = owned;
  const row = await readEditModule(context, edit);
  if (!row) return { kind: 'refused', note: MISSING_MODULE_NOTE };
  const decision = await readUndoDecision(context, edit, row);
  if (decision.kind === 'done') return { kind: 'undone' };
  if (decision.kind === 'blocked') return { kind: 'refused', note: decision.note };
  const restored = await restorePreviousPack(context, row);
  await saveCourseModuleProgress(context, course._id);
  await context.db.patch(edit._id, { status: 'undone' });
  const learnerCourseId = readGeneratedLearnerCourseId(course.slug);
  await dropChangedAnswers(context, { ownerId, learnerCourseId, before: row.pack, after: restored });
  await scheduleCourseIndex(context, course._id);
  return { kind: 'undone' };
}
