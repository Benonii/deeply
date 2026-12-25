import type { Block, Challenge, GlossaryTerm, ModulePack } from '../lib/courseSchema';
import type { ConceptMap } from '../lib/conceptMapSchema';
import type { CodeLogicTrace, CodeLogicVersion, ReaderQuestion } from '../lib/types';
import type { RunnableLanguage } from '../lib/types';
import type { CheckSubmission, CodeRunReport } from './submissionSchema';
import type { DiagramRubric } from './validators';

export type CheckID =
  | 'code-runs'
  | 'answer-keys'
  | 'facts-cited'
  | 'order'
  | 'jargon'
  | 'load'
  | 'readable-names'
  | 'quiz-quality'
  | 'links-and-videos'
  | 'teaching-quality'
  | 'quiz-placement'
  | 'quiz-transfer'
  | 'quiz-repeats'
  | 'term-order'
  | 'short-names'
  | 'code-logic'
  | 'diagram-layout'
  | 'diagram-helps';

export type CheckStage = 'code' | 'network' | 'agent';

export type CheckMode = 'on' | 'off' | 'shadow';

export interface CheckProblem {
  where: string;
  message: string;
  size?: number;
}

export interface CheckOutcome {
  pass: boolean;
  problems: CheckProblem[];
  fixNote: string;
  shouldBlockPublishing?: boolean;
}

export interface CheckResult extends CheckOutcome {
  checkId: CheckID;
  version: string;
  mode: CheckMode;
}

export interface CheckInput {
  pack: ModulePack;
  map: ConceptMap;
  challenges?: Challenge[];
  termsTaughtEarlier?: GlossaryTerm[];
  otherModules?: ModulePack[];
  submission?: CheckSubmission;
  codeRunsInBrowserRuntime?: CodeRunReport[];
  codeLogicTraces?: CodeLogicTrace[];
  diagramJudgments?: DiagramJudgment[];
}

export interface CheckModule {
  checkId: CheckID;
  version: string;
  stage: CheckStage;
  prompt?: string;
  appliesTo?: (input: CheckInput) => boolean;
  run: (input: CheckInput) => CheckOutcome | Promise<CheckOutcome>;
}

export interface CheckRegistration {
  check: CheckModule;
  mode: CheckMode;
}

export interface RunChecksOptions {
  registry?: CheckRegistration[];
  stages?: CheckStage[];
}

export interface ChecksRun {
  results: CheckResult[];
  skipped: CheckID[];
}

export type ModuleVerdict =
  | { kind: 'pass' }
  | { kind: 'retry'; nextAttempt: number; fixNotes: string[] }
  | { kind: 'publish-unverified'; fixNotes: string[] };

export interface TextField {
  where: string;
  text: string;
}

export interface RunnableCodeBlock {
  position: number;
  where: string;
  lang: RunnableLanguage;
  code: string;
  expectedOutput?: string;
}

export interface AuthoredCodeBlock {
  position: number;
  where: string;
  lang: string;
  code: string;
}

export interface QuizQuestion {
  position: number;
  where: string;
  question: string;
  options: string[];
  answer: number;
  conceptId?: string;
}

export type QuestionKind = 'quiz question' | 'quick check';

export interface ComparedQuestion extends QuizQuestion {
  kind: QuestionKind;
  moduleTitle: string;
  words: Set<string>;
}

export interface QuestionRepeat {
  repeated: ComparedQuestion;
  original: ComparedQuestion;
  sharedWords: number;
}

export interface TrimmedModule {
  pack: ModulePack;
  leftOut: string[];
}

export interface LinkTarget {
  where: string;
  url: string;
}

export interface VideoTarget {
  position: number;
  where: string;
  youtubeId: string;
  startSec: number;
  endSec: number;
}

export interface PlacedBlock {
  position: number;
  sectionId: string;
  where: string;
  block: Block;
}

export interface TextPlace {
  field: number;
  offset: number;
  where: string;
}

export interface ReadingField {
  where: string;
  text: string;
  isKeyTerm: boolean;
  isKeyTermDefinition?: boolean;
}

export interface TermForms {
  id: string;
  term: string;
  forms: string[];
}

export interface TermMention {
  start: number;
  end: number;
  text: string;
}

export interface TermUse extends TextPlace {
  text: string;
}

export interface DefinitionContext {
  newForms: TermForms[];
  knownWords: Set<string>;
  taughtAt: Map<string, TextPlace>;
}

export interface CodeLogicSubject {
  version: CodeLogicVersion;
  lines: string[];
}

export interface StepRange {
  step: number;
  range: [number, number];
}

export type DiagramKind = 'code' | 'flow';

export interface JudgedDiagram {
  where: string;
  kind: DiagramKind;
  text: string;
  readerQuestions: ReaderQuestion[];
}

export interface ModelReply {
  text: string;
  inputTokens: number;
  outputTokens: number;
}

export type AskModel = (prompt: string) => Promise<ModelReply>;

export interface DiagramJudgment {
  where: string;
  answers: string[];
  scores?: DiagramRubric;
  note?: string;
  error?: string;
  inputTokens?: number;
  outputTokens?: number;
}

export interface MissedQuestion {
  question: string;
  expected: string;
  answered: string;
}

export interface AnswerGrade {
  correct: number;
  total: number;
  missed: MissedQuestion[];
}

export interface DiagramCriterion {
  key: keyof DiagramRubric;
  label: string;
  fix: string;
}
