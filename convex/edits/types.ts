import type { Infer } from 'convex/values';
import type { z } from 'zod';

import type { Id } from '../_generated/dataModel';
import type { ActionCtx } from '../_generated/server';
import type { CheckResult } from '../checks/types';
import type { ConceptMap } from '../lib/conceptMapSchema';
import type { ModulePack } from '../lib/courseSchema';
import type { addExampleInput, addTermInput, editChange, fixCodeSampleInput } from './validators';
import type { courseEditStatus, courseEditTool, fixQuizQuestionInput, rewriteSectionInput } from './validators';
import type { sectionBlock } from './validators';

export type CourseEditTool = Infer<typeof courseEditTool>;

export type CourseEditStatus = Infer<typeof courseEditStatus>;

export type EditChange = Infer<typeof editChange>;

export type RewriteSectionInput = z.infer<typeof rewriteSectionInput>;

export type AddExampleInput = z.infer<typeof addExampleInput>;

export type FixCodeSampleInput = z.infer<typeof fixCodeSampleInput>;

export type FixQuizQuestionInput = z.infer<typeof fixQuizQuestionInput>;

export type AddTermInput = z.infer<typeof addTermInput>;

export type SectionBlockInput = z.infer<typeof sectionBlock>;

export type CourseEditInput =
  | { tool: 'rewrite_section'; input: RewriteSectionInput }
  | { tool: 'add_example'; input: AddExampleInput }
  | { tool: 'fix_code_sample'; input: FixCodeSampleInput }
  | { tool: 'fix_quiz_question'; input: FixQuizQuestionInput }
  | { tool: 'add_term'; input: AddTermInput };

export interface OpenModule {
  pack: ModulePack;
  sectionId: string | null;
}

export type PackEditBuild =
  | { kind: 'built'; pack: ModulePack; change: EditChange }
  | { kind: 'refused'; problem: string };

export interface EditCheckReport {
  checkResults: CheckResult[];
  lintProblems: string[];
}

export interface StoredModule {
  moduleNumber: number;
  pack: ModulePack;
  packHash: string;
}

export interface EditTarget {
  courseId: Id<'courses'>;
  map: ConceptMap;
  modules: StoredModule[];
}

export interface CourseEditScope {
  learnerCourseId: string;
  moduleId: string | null;
  sectionId: string | null;
}

export type CourseEditOutcome =
  | {
      kind: 'saved';
      editId: string;
      moduleId: string;
      moduleTitle: string;
      change: EditChange;
      reason: string;
    }
  | { kind: 'refused'; notes: string[]; triesLeft: number; message: string };

export type SaveEditResult = { kind: 'saved'; editId: string } | { kind: 'refused'; problem: string };

export type UndoDecision = { kind: 'ready' } | { kind: 'done' } | { kind: 'blocked'; note: string };

export interface CourseEditView {
  status: CourseEditStatus;
  undo: UndoDecision;
}

export type UndoEditResult = { kind: 'undone' } | { kind: 'refused'; note: string };

export interface UndoDecisionInput {
  status: CourseEditStatus;
  packHash: string;
  currentPackHash: string;
  hasNewerSavedEdit: boolean;
  previousPackCount: number;
}

export interface EditRunContext {
  actionContext: ActionCtx;
  ownerId: string;
  scope: CourseEditScope;
}

export type EditRunResult =
  | { kind: 'saved'; editId: string; pack: ModulePack; change: EditChange }
  | { kind: 'refused'; notes: string[] };

export interface SaveEditInput {
  ownerId: string;
  courseId: Id<'courses'>;
  moduleNumber: number;
  basePackHash: string;
  pack: ModulePack;
  tool: CourseEditTool;
  reason: string;
}
