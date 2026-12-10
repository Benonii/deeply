import type { PolarRequest, PolarServer } from '../convex/lib/polarTypes.ts';
import type { CheckID, CheckMode, CheckProblem } from '../convex/checks/types.ts';
import type { ConceptMap } from '../convex/lib/conceptMapSchema.ts';
import type { CodeBlock, CodeLogic, ModulePack } from '../convex/lib/courseSchema.ts';

export interface StoredCourse {
  _id: string;
  slug: string;
  topic?: string;
  meta?: unknown;
}

export interface StoredModule {
  courseId: string;
  n: number;
  status?: string;
  pack?: unknown;
}

export interface StoredRequest {
  _id: string;
  courseId?: string;
}

export interface StoredBuild {
  requestId: string;
  map?: unknown;
}

export interface ModuleToAudit {
  courseSlug: string;
  moduleNumber: number;
  pack: ModulePack;
}

export interface SampleFailure {
  courseSlug: string;
  moduleNumber: number;
  moduleID: string;
  where: string;
  message: string;
  shouldBlockPublishing: boolean;
}

export interface AuditSource {
  exportDirectory?: string;
  deploymentArguments: string[];
}

export type CourseOrigin = 'generated' | 'builtin';

export interface CourseToAudit {
  slug: string;
  title: string;
  origin: CourseOrigin;
  map: ConceptMap | null;
  modules: ModuleToAudit[];
}

export type AuditCheckID = CheckID | 'pack-schema';

export interface FailedCheck {
  checkId: AuditCheckID;
  mode: CheckMode;
  problems: CheckProblem[];
  fixNote: string;
}

export interface ModuleAudit {
  courseSlug: string;
  courseTitle: string;
  origin: CourseOrigin;
  moduleNumber: number;
  moduleID: string;
  moduleTitle: string;
  checksRun: AuditCheckID[];
  failures: FailedCheck[];
}

export interface AuditOptions {
  source: AuditSource;
  fixesDirectory?: string;
  jsonOutput?: string;
  includesBuiltins: boolean;
}

export interface BlockPlace {
  sectionIndex: number;
  blockIndex: number;
}

export interface BlockNeedingLogic extends BlockPlace {
  where: string;
  lineCount: number;
  block: CodeBlock;
}

export interface PlacedLogic {
  place: BlockPlace;
  logic: CodeLogic;
}

export interface LogicAttempt {
  logic: CodeLogic;
  notes: string[];
}

export interface BlockLogicResult {
  where: string;
  sectionIndex: number;
  blockIndex: number;
  lineCount: number;
  hasPassed: boolean;
  attempts: number;
  logic?: CodeLogic;
  problems: string[];
}

export interface ModuleToBackfill {
  courseId: string;
  moduleNumber: number;
  pack: ModulePack;
}

export interface ModuleBackfill {
  courseId: string;
  moduleNumber: number;
  moduleID: string;
  blocks: BlockLogicResult[];
  pack: ModulePack;
  writeStatus?: string;
}

export interface BackfillOptions {
  source: AuditSource;
  courseId?: string;
  isDryRun: boolean;
  logicDirectory?: string;
  outputDirectory: string;
}

export interface AdminAuthClient {
  setAdminAuth: (token: string) => void;
}

export interface PolarSetupOptions {
  server: PolarServer;
  webhookURL: string | undefined;
  shouldArchivePacks: boolean;
  shouldArchivePayAsYouGo: boolean;
  isDryRun: boolean;
}

export interface PolarSetupClient {
  read: (path: string) => Promise<unknown>;
  write: (request: PolarRequest, placeholderID: string) => Promise<unknown>;
}
