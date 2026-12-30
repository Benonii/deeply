import { internal } from '../_generated/api';
import { lintLessonV2 } from '../lib/lessonLint';
import { addExample, rewriteSection } from './sectionEdits';
import { splitSection } from './sectionSplit';
import { fixCodeSample } from './blockEdits';
import { fixQuizQuestion } from './questionEdits';
import { addTerm } from './termEdits';
import { listNewFixNotes } from './checkProblems';
import { listLaterModuleNotes, listTermsTaughtIn } from './courseChecks';
import { hashPack } from './history';

import type { ActionCtx } from '../_generated/server';
import type { ConceptMap } from '../lib/conceptMapSchema';
import type { ModulePack } from '../lib/courseSchema';
import type { CourseContext, CourseEditInput, CourseEditScope, EditCheckReport, EditTarget } from './types';
import type { EditRunContext, EditRunResult, OpenModule } from './types';
import type { BuiltEdit, EditChange, MovedSection } from './types';
import type { PackEditBuild, StoredModule } from './types';

const NO_OPEN_MODULE =
  'No module of this course is open in the pane, and this edit changes the open module only. Ask the person to open the module first.';

function buildModuleEdit(open: OpenModule, edit: Exclude<CourseEditInput, { tool: 'add_term' }>): PackEditBuild {
  if (edit.tool === 'rewrite_section') return rewriteSection(open, edit.input);
  if (edit.tool === 'split_section') return splitSection(open, edit.input);
  if (edit.tool === 'add_example') return addExample(open, edit.input);
  if (edit.tool === 'fix_code_sample') return fixCodeSample(open, edit.input);
  return fixQuizQuestion(open, edit.input);
}

export function buildEdit(target: EditTarget, scope: CourseEditScope, edit: CourseEditInput): PackEditBuild {
  const packs = target.modules.map((stored) => stored.pack);
  if (edit.tool === 'add_term') return addTerm(packs, edit.input);
  const pack = packs.find((candidate) => candidate.id === scope.moduleId);
  if (!pack) return { kind: 'refused', problem: NO_OPEN_MODULE };
  return buildModuleEdit({ pack, sectionId: scope.sectionId }, edit);
}

async function runModuleChecks(
  actionContext: ActionCtx,
  pack: ModulePack,
  map: ConceptMap,
  course: CourseContext
): Promise<EditCheckReport> {
  const lintProblems = lintLessonV2(pack, map, {
    termIdsTaughtEarlier: new Set(course.termsTaughtEarlier.map((term) => term.id))
  });
  const run = await actionContext.runAction(internal.checks.actions.runModuleChecks, {
    request: { pack, map, ...course, stages: ['code'] }
  });
  if (run.data === null) return { checkResults: [], lintProblems: [...lintProblems, run.message] };
  return { checkResults: run.data.results, lintProblems };
}

function readMovedSection(change: EditChange): MovedSection | null {
  if (change.kind !== 'split') return null;
  return { oldSectionId: change.oldSectionId, newSectionId: change.location.sectionId };
}

async function checkEditedModule(actionContext: ActionCtx, target: EditTarget, base: StoredModule, build: BuiltEdit) {
  const earlier = target.modules
    .filter((stored) => stored.moduleNumber < base.moduleNumber)
    .map((stored) => stored.pack);
  const otherModules = target.modules
    .filter((stored) => stored.moduleNumber !== base.moduleNumber)
    .map((stored) => stored.pack);
  const course = { termsTaughtEarlier: listTermsTaughtIn(earlier), otherModules };
  const editedReport = await runModuleChecks(actionContext, build.pack, target.map, course);
  if (listNewFixNotes(editedReport, null).length === 0) return [];
  const baseReport = await runModuleChecks(actionContext, base.pack, target.map, course);
  return listNewFixNotes(editedReport, baseReport, readMovedSection(build.change));
}

async function checkEdit(actionContext: ActionCtx, target: EditTarget, base: StoredModule, build: BuiltEdit) {
  const moduleNotes = await checkEditedModule(actionContext, target, base, build);
  const packs = target.modules.map((stored) => stored.pack);
  return [...moduleNotes, ...(await listLaterModuleNotes(packs, build.pack, target.map))];
}

export async function runCourseEdit(runContext: EditRunContext, edit: CourseEditInput): Promise<EditRunResult> {
  const { actionContext, ownerId, scope } = runContext;
  const target = await actionContext.runQuery(internal.edits.rows.readTarget, {
    ownerId,
    learnerCourseId: scope.learnerCourseId
  });
  if (!target) return { kind: 'refused', notes: ['This course cannot be edited from this chat.'] };
  const build = buildEdit(target, scope, edit);
  if (build.kind === 'refused') return { kind: 'refused', notes: [build.problem] };
  const base = target.modules.find((stored) => stored.pack.id === build.pack.id);
  if (!base) return { kind: 'refused', notes: [NO_OPEN_MODULE] };
  if (hashPack(build.pack) === base.packHash) return { kind: 'refused', notes: ['The edit changes nothing.'] };
  const notes = await checkEdit(actionContext, target, base, build);
  if (notes.length > 0) return { kind: 'refused', notes };
  const saved = await actionContext.runMutation(internal.edits.rows.save, {
    ownerId,
    courseId: target.courseId,
    moduleNumber: base.moduleNumber,
    basePackHash: base.packHash,
    pack: build.pack,
    tool: edit.tool,
    reason: edit.input.reason
  });
  if (saved.kind === 'refused') return { kind: 'refused', notes: [saved.problem] };
  return {
    kind: 'saved',
    editId: saved.editId,
    moduleNumber: base.moduleNumber,
    pack: build.pack,
    change: build.change
  };
}
