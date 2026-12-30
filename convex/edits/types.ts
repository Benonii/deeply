import type { Infer } from 'convex/values';
import type { z } from 'zod';

import type { Id } from '../_generated/dataModel';
import type { ActionCtx } from '../_generated/server';
import type { CheckResult } from '../checks/types';
import type { ConceptMap } from '../lib/conceptMapSchema';
import type { Block, GlossaryTerm, ModulePack, ModuleQuizQuestion, Section } from '../lib/courseSchema';
import type { addExampleInput, addTermInput, fixCodeSampleInput } from './validators';
import type { courseEditStatus, courseEditTool, fixQuizQuestionInput, rewriteSectionInput } from './validators';
import type { sectionBlock, splitSectionInput } from './validators';

export type CourseEditTool = Infer<typeof courseEditTool>;

export type CourseEditStatus = Infer<typeof courseEditStatus>;

export type CardBlockType = Block['type'];

export interface CardBlock {
  type: CardBlockType;
  text: string;
}

export interface EditLocation {
  moduleId: string;
  sectionId: string;
  blockIndex: number | null;
  isInQuiz?: boolean;
}

interface EditChangeBase {
  where: string;
  location: EditLocation;
}

export interface SectionChange extends EditChangeBase {
  kind: 'section';
  titleBefore: string;
  titleAfter: string;
  before: CardBlock[];
  after: CardBlock[];
}

export interface SplitChange extends EditChangeBase {
  kind: 'split';
  oldSectionId: string;
  oldTitle: string;
  newTitle: string;
  blocks: CardBlock[];
}

export interface ExampleChange extends EditChangeBase {
  kind: 'example';
  sectionTitle: string;
  previousText: string | null;
  blocks: CardBlock[];
}

export interface CodeSampleFields {
  lang: string;
  code: string;
  expectedOutput: string | null;
  note: string | null;
}

export interface CodeSampleChange extends EditChangeBase {
  kind: 'code';
  before: CodeSampleFields;
  after: CodeSampleFields;
}

export interface QuizQuestionFields {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

export interface QuizQuestionChange extends EditChangeBase {
  kind: 'quiz';
  before: QuizQuestionFields;
  after: QuizQuestionFields;
}

export interface TermFirstUse {
  sectionTitle: string;
  textBefore: string;
  termText: string;
  textAfter: string;
}

export interface TermChange extends EditChangeBase {
  kind: 'term';
  term: string;
  definition: string;
  firstUse: TermFirstUse;
}

export type EditChange =
  | SectionChange
  | SplitChange
  | ExampleChange
  | CodeSampleChange
  | QuizQuestionChange
  | TermChange;

export interface LegacyEditChange {
  where: string;
  before: string;
  after: string;
}

export type DiffMark = 'same' | 'added' | 'removed';

export interface SequenceStep<Entry> {
  mark: DiffMark;
  entry: Entry;
}

export type WordRun = { mark: 'same'; text: string } | { mark: 'change'; removed: string; added: string };

export type WordPiece = { mark: DiffMark; text: string } | { mark: 'skip' };

export type CodeLine = { mark: DiffMark; text: string } | { mark: 'skip'; count: number };

export type TextDiff = { kind: 'words'; pieces: WordPiece[] } | { kind: 'lines'; lines: CodeLine[] };

export type BlockDiffEntry =
  | { kind: 'unchanged'; count: number }
  | { kind: 'added'; block: CardBlock }
  | { kind: 'removed'; block: CardBlock }
  | { kind: 'changed'; before: CardBlock; block: CardBlock; diff: TextDiff };

export interface ChangeCounts {
  added: number;
  removed: number;
  changed: number;
}

export type RewriteSectionInput = z.infer<typeof rewriteSectionInput>;

export type SplitSectionInput = z.infer<typeof splitSectionInput>;

export type AddExampleInput = z.infer<typeof addExampleInput>;

export type FixCodeSampleInput = z.infer<typeof fixCodeSampleInput>;

export type FixQuizQuestionInput = z.infer<typeof fixQuizQuestionInput>;

export type QuestionPlace = NonNullable<FixQuizQuestionInput['place']>;

export type QuestionFields = Pick<ModuleQuizQuestion, 'q' | 'options' | 'answer' | 'explain'>;

export interface EditableQuestion {
  place: QuestionPlace;
  position: number;
  fields: QuestionFields;
  location: EditLocation;
  replace: (fields: QuestionFields) => ModulePack;
}

export type AddTermInput = z.infer<typeof addTermInput>;

export type SectionBlockInput = z.infer<typeof sectionBlock>;

export type CourseEditInput =
  | { tool: 'rewrite_section'; input: RewriteSectionInput }
  | { tool: 'split_section'; input: SplitSectionInput }
  | { tool: 'add_example'; input: AddExampleInput }
  | { tool: 'fix_code_sample'; input: FixCodeSampleInput }
  | { tool: 'fix_quiz_question'; input: FixQuizQuestionInput }
  | { tool: 'add_term'; input: AddTermInput };

export interface OpenModule {
  pack: ModulePack;
  sectionId: string | null;
}

export interface BuiltEdit {
  kind: 'built';
  pack: ModulePack;
  change: EditChange;
}

export type PackEditBuild = BuiltEdit | { kind: 'refused'; problem: string };

export interface EditCheckReport {
  checkResults: CheckResult[];
  lintProblems: string[];
}

export interface CourseContext {
  termsTaughtEarlier: GlossaryTerm[];
  otherModules: ModulePack[];
}

export interface MovedSection {
  oldSectionId: string;
  newSectionId: string;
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
      summary: string;
      reason: string;
      editId: string;
      moduleId: string;
      moduleNumber: number;
      moduleTitle: string;
      change: EditChange;
      blocksNow?: string;
    }
  | { kind: 'refused'; notes: string[]; triesLeft: number; message: string };

export type SavedEditOutcome = Extract<CourseEditOutcome, { kind: 'saved' }>;

export type LegacySavedEditOutcome = Omit<SavedEditOutcome, 'summary' | 'moduleNumber' | 'change'> & {
  change: LegacyEditChange;
};

export type StoredCourseEditOutcome =
  | SavedEditOutcome
  | LegacySavedEditOutcome
  | Extract<CourseEditOutcome, { kind: 'refused' }>;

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
  | { kind: 'saved'; editId: string; moduleNumber: number; pack: ModulePack; change: EditChange }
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

export interface MarkedText {
  text: string;
  textBefore: string;
  termText: string;
  textAfter: string;
}

export interface MarkedBlock {
  block: Block;
  marked: MarkedText;
}

export interface MarkedPack {
  pack: ModulePack;
  section: Section;
  blockIndex: number;
  marked: MarkedText;
}
