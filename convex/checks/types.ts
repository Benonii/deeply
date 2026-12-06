import type { Block, Challenge, GlossaryTerm, ModulePack } from '../lib/courseSchema';
import type { ConceptMap } from '../lib/conceptMapSchema';
import type { CodeLogicTrace, CodeLogicVersion, RunnableLanguage } from '../lib/types';
import type { CheckSubmission, CodeRunReport } from './submissionSchema';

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
  | 'term-order'
  | 'short-names'
  | 'code-logic'
  | 'diagram-layout';

export type CheckStage = 'code' | 'network' | 'agent';

export type CheckMode = 'on' | 'off' | 'shadow';

export interface CheckProblem {
  where: string;
  message: string;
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
  submission?: CheckSubmission;
  codeRunsInBrowserRuntime?: CodeRunReport[];
  codeLogicTraces?: CodeLogicTrace[];
}

export interface CheckModule {
  checkId: CheckID;
  version: string;
  stage: CheckStage;
  prompt?: string;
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
