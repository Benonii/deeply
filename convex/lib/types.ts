import type { UIMessage } from 'ai';
import type { z } from 'zod';
import type { Infer, ObjectType } from 'convex/values';

import type { Doc, Id } from '../_generated/dataModel';
import type { drawChartInput, drawDiagramInput, drawTableInput } from '../chat/validators';
import type { CoursePageHit } from '../courseSearch/types';
import type { courseCardFilter } from './courseCards';
import type { courseRequestOrigin, courseRequestStage, courseRequestStatus } from './courseRequests';
import type { courseRequestFields } from './courseRequests';
import type { courseRequestParent, subCourseAnchor, subCourseChoice } from './courseRequests';
import type { subCourseStart } from './courseRequests';
import type { articleCheckInOutcome, conceptActivityDetail, conceptActivityInput } from './validators';
import type { conceptActivityRow, masteryCard, masteryRow } from './validators';
import type { chatCourseKind, courseChatOpening } from './validators';
import type { chatImageMediaType, chatMemory, conceptScore } from './validators';
import type { quizAttemptAnswer } from './validators';
import type { meteredUsage, plan, recordUsageInput } from './validators';
import type { usageKind } from './validators';
import type { quickCheckAnswerRow, quizChoice } from './validators';
import type { ConceptMap } from './conceptMapSchema';
import type { Block, CodeLogic, CoursePack } from './courseSchema';
import type { ModulePack } from './courseSchema';

export type ModelProvider = 'openai' | 'anthropic';

export type ModelEffort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export interface TermReference {
  id: string;
  display: string;
}

export type InlineToken =
  | { kind: 'text'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'bold'; text: string }
  | { kind: 'emphasis'; text: string }
  | { kind: 'citation'; text: string }
  | { kind: 'term'; text: string; termId: string }
  | { kind: 'definition'; text: string; definition: string }
  | { kind: 'link'; text: string; href: string };

export interface DefinitionReference {
  display: string;
  definition: string;
}

export interface Citation {
  sourceId: string;
}

export interface LessonLintOptions {
  termIdsTaughtEarlier?: Set<string>;
  codeReferenceIds?: Set<string>;
  parentTerms?: ParentTaughtTerm[];
}

export type MasteryCard = Infer<typeof masteryCard>;

export interface Learner {
  deviceId: string;
  userId?: string;
}

export type MasteryRow = Infer<typeof masteryRow>;
export type ConceptActivityRow = Infer<typeof conceptActivityRow>;
export type QuickCheckAnswerRow = Infer<typeof quickCheckAnswerRow>;
export type ConceptActivityInput = Infer<typeof conceptActivityInput>;
export type ConceptActivityDetail = Infer<typeof conceptActivityDetail>;
export type ArticleCheckInOutcome = Infer<typeof articleCheckInOutcome>;

export interface CourseLearningState {
  concepts: MasteryRow[];
  activity: ConceptActivityRow[];
}

export type CourseRequestStage = Infer<typeof courseRequestStage>;

export type CourseRequestStatus = Infer<typeof courseRequestStatus>;

export type CourseRequestOrigin = Infer<typeof courseRequestOrigin>;

export interface CourseRequestView {
  id: Id<'courseRequests'>;
  topic: string;
  goal: string | null;
  status: CourseRequestStatus;
  stepsDone: CourseRequestStage[];
  origin: CourseRequestOrigin;
  courseId: Id<'courses'> | null;
  error: string | null;
  createdAt: number;
  updatedAt: number;
  parent: ParentCourseView | null;
  isServerBuilt: boolean;
  size: 'brief' | null;
  material: string | null;
}

export type CourseModuleStatus = 'pending' | 'writing' | 'ready' | 'failed';

export interface CourseModuleView {
  id: string;
  n: number;
  status: CourseModuleStatus;
  attempts: number;
  isUnverified: boolean;
}

export interface ModuleMarkdownSource {
  n: number;
  title: string;
  summary: string;
  status: CourseModuleStatus;
  isUnverified?: boolean;
  pack?: ModulePack;
}

export interface OwnedCourseSummary {
  slug: string;
  title: string;
  status: string;
  readyModuleCount: number;
  moduleCount: number;
}

export interface CourseMarkdownSource {
  title: string;
  tagline: string;
  summary: string;
  modules: ModuleMarkdownSource[];
}

export interface EngineCourseView {
  id: Id<'courses'>;
  slug: string;
  status: string;
  challengeCount: number;
}

export interface EngineStateView {
  request: CourseRequestView;
  sourceCount: number;
  map: unknown;
  course: EngineCourseView | null;
  modules: CourseModuleView[];
}

export interface ModuleOutlineRow {
  id: string;
  n: number;
  title: string;
  summary: string;
}

export type ModuleFate = 'pass' | 'retry' | 'publish-unverified';

export interface CheckRunView {
  moduleId: string;
  attempt: number;
  checkId: string;
  version: string;
  mode: 'on' | 'off' | 'shadow';
  pass: boolean;
  problemCount: number;
  fixNote: string;
}

export type BeginAttemptResult =
  | { status: 'begun'; attempt: number }
  | { status: 'unknownRequest' }
  | { status: 'noCourse' }
  | { status: 'unknownModule' }
  | { status: 'wrongStage'; stage: CourseRequestStatus };

export type FinishAttemptResult =
  | { status: 'stored'; modules: CourseModuleView[]; isEveryModuleReady: boolean }
  | { status: 'unknownRequest' }
  | { status: 'noCourse' }
  | { status: 'unknownModule' };

export type SaveResearchResult =
  | { status: 'saved'; size: 'brief' | null }
  | { status: 'unknownRequest' }
  | { status: 'serverBuilt' }
  | { status: 'wrongStage'; stage: CourseRequestStatus };

export type SaveMapResult =
  | { status: 'saved'; slug: string; courseId: Id<'courses'> }
  | { status: 'unknownRequest' }
  | { status: 'serverBuilt' }
  | { status: 'wrongStage'; stage: CourseRequestStatus };

export type SaveChallengesResult =
  | { status: 'saved'; challengeCount: number }
  | { status: 'unknownRequest' }
  | { status: 'noCourse' };

export type PublishCourseResult =
  | { status: 'published'; slug: string; moduleCount: number; unverifiedCount: number }
  | { status: 'unknownRequest' }
  | { status: 'noCourse' }
  | { status: 'modulesPending'; pending: CourseModuleView[] }
  | { status: 'alreadyPublished'; slug: string };

export type BearerCredentialReading =
  | { kind: 'missing' }
  | { kind: 'malformed' }
  | { kind: 'agentKey'; secret: string }
  | { kind: 'accessToken'; token: string };

export interface AgentKeyView {
  id: Id<'agentKeys'>;
  name: string;
  prefix: string;
  createdAt: number;
  lastUsedAt: number | null;
}

export type AgentKeyAuthResult =
  | { status: 'authenticated'; userId: string }
  | { status: 'unknownKey' }
  | { status: 'revokedKey' }
  | { status: 'rateLimited'; retryAfterMs: number };

export type CallerAuthResult = { status: 'authenticated'; userId: string } | { status: 'rejected'; response: Response };

export type AgentCallAdmission = { status: 'admitted' } | { status: 'rateLimited'; retryAfterMs: number };

export type CreateAgentKeyResult =
  | { status: 'created'; secret: string; key: AgentKeyView }
  | { status: 'auth' }
  | { status: 'invalid'; message: string }
  | { status: 'rateLimited'; retryAfterMs: number };

export type CourseCardFilter = Infer<typeof courseCardFilter>;

export type CourseCardStatus =
  | { kind: 'building'; stage: CourseRequestStage; stepsDone: CourseRequestStage[] }
  | { kind: 'ready' }
  | { kind: 'failed'; reason: string | null };

export interface CourseRequestProgress {
  status: CourseRequestStatus;
  origin: CourseRequestOrigin;
  size?: 'brief';
  error?: string;
}

export interface CourseModuleProgress {
  total: number;
  ready: number;
  conceptCount: number;
}

export interface CourseCardView {
  key: string;
  title: string;
  tagline: string;
  status: CourseCardStatus;
  href: string | null;
  origin: CourseRequestOrigin | null;
  requestId: Id<'courseRequests'> | null;
  modules: CourseModuleProgress | null;
  pickup: CoursePickup | null;
  createdAt: number;
  updatedAt: number;
}

export type CreateCourseRequestOutcome =
  | { kind: 'created'; requestId: string; topic: string; chatId: string; isInNewChat: boolean }
  | { kind: 'rejected'; problem: string };

export type OfferCourseOutcome =
  | { kind: 'offered'; topic: string; goal?: string }
  | { kind: 'rejected'; problem: string };

export type OfferNewChatOutcome = { kind: 'offered'; question: string } | { kind: 'rejected'; problem: string };

export type StartOfferedCourseOutcome =
  | { kind: 'started'; requestId: string; chatId: string; isInNewChat: boolean }
  | { kind: 'rejected'; problem: string };

export type CourseRequestFields = ObjectType<typeof courseRequestFields>;

export interface CourseRequestPlacement {
  requestId: Id<'courseRequests'>;
  chatId: Id<'chats'>;
  isInNewChat: boolean;
}

export interface ChatOwnership {
  ownerId: string;
}

export interface ChatCourseLink {
  courseId?: string;
  requestId?: Id<'courseRequests'>;
}

export interface ChatLinks extends ChatCourseLink {
  parentChatId?: Id<'chats'>;
}

export type SubCourseAnchor = Infer<typeof subCourseAnchor>;

export type CourseRequestParent = Infer<typeof courseRequestParent>;

export type SubCourseStart = ObjectType<typeof subCourseStart>;

export type SubCourseChoice = Infer<typeof subCourseChoice>;

export interface ParentTaughtTerm {
  id: string;
  term: string;
  definition: string;
  moduleId: string;
  moduleNumber: number;
}

export interface ParentTaughtConcept {
  id: string;
  name: string;
  moduleNumber: number;
}

export interface SubCourseAnchorView {
  moduleId: string;
  moduleNumber: number | null;
  moduleTitle: string | null;
  sectionId: string | null;
  sectionTitle: string | null;
  quote: string | null;
}

export interface ParentCourseView {
  courseId: string;
  learnerCourseId: string;
  chatId: Id<'chats'> | null;
  title: string;
  anchor: SubCourseAnchorView;
  taughtUntilModule: number | null;
  knownTerms: ParentTaughtTerm[];
  taughtConcepts: ParentTaughtConcept[];
}

export type CheckedSubCourseStart =
  | { kind: 'accepted'; topic: string; goal?: string; anchor: SubCourseAnchor }
  | { kind: 'rejected'; problem: string };

export type StartSubCourseOutcome =
  | { kind: 'started'; chatId: Id<'chats'>; requestId: Id<'courseRequests'>; parentChatId: Id<'chats'> }
  | { kind: 'rejected'; problem: string }
  | { kind: 'rate limited'; retryAfterMs: number };

export interface SubCourseProposal {
  topic: string;
  goal?: string;
  parentCourseTitle: string;
  anchor: SubCourseAnchor;
  moduleNumber: number;
  moduleTitle: string;
  sectionTitle?: string;
}

export type ProposeSubCourseOutcome =
  | ({ kind: 'proposed'; otherCourses?: 'noMatch' } & SubCourseProposal)
  | { kind: 'covered'; match: CoursePageHit; proposal: SubCourseProposal }
  | { kind: 'rejected'; problem: string };

export interface SubCourseLineData {
  chatId: string;
  topic: string;
}

export type RemoveChatOutcome =
  | { kind: 'removed'; removedChatIds: Id<'chats'>[]; movedChatIds: Id<'chats'>[]; removedCourseIds: string[] }
  | { kind: 'choice needed'; subCourseCount: number }
  | { kind: 'missing' };

export interface StoredChatMessage {
  _id: string;
  role: 'user' | 'assistant';
  parts: unknown[];
  clientMessageId?: string;
  isCutOff?: boolean;
}

export interface SavedChatMessage {
  role: UIMessage['role'];
  parts: UIMessage['parts'];
  clientMessageId?: string;
  isCutOff?: boolean;
}

export interface ChatTailRow {
  id: string;
  role: 'user' | 'assistant';
  clientMessageId?: string;
}

export type ChatTurn =
  | { kind: 'started'; chatId: Id<'chats'>; messageId: Id<'chatMessages'> | null }
  | { kind: 'chat missing' }
  | { kind: 'image rejected'; message: string };

export type ChatImageMediaType = Infer<typeof chatImageMediaType>;

export type ChatQuoteOrigin = 'reply' | 'course' | 'code';

export interface ChatQuoteData {
  text: string;
  note: string;
  origin: ChatQuoteOrigin;
  messageId?: string;
  label?: string;
  replyStart?: string;
}

export type TurnInput =
  | { kind: 'accepted'; text: string; imageIds: string[]; quotes: ChatQuoteData[] }
  | { kind: 'rejected'; status: 400; message: string };

export type QuoteReading = { kind: 'read'; quotes: ChatQuoteData[] } | { kind: 'rejected'; message: string };

export type ImageIdReading = { kind: 'read'; imageIds: string[] } | { kind: 'rejected'; message: string };

export interface ChatImageUpload {
  contentType: string | undefined;
  byteSize: number;
  width: number;
  height: number;
}

export type UploadCheck = { kind: 'accepted'; mediaType: ChatImageMediaType } | { kind: 'rejected'; message: string };

export type ChatImageRegistration =
  | { kind: 'registered'; imageId: Id<'chatImages'>; width: number; height: number }
  | { kind: 'rejected'; message: string };

export interface ChatImageClaim {
  ownerId: string;
  chatId?: Id<'chats'>;
  messageId?: Id<'chatMessages'>;
}

export interface StoredImagePart {
  type: 'file';
  mediaType: ChatImageMediaType;
  filename: string;
  imageId: string;
}

export interface ShownImage {
  imageId: string;
  url: string;
  mediaType: ChatImageMediaType;
  filename: string;
  width: number;
  height: number;
  caption?: string;
}

export interface ShownImagePart {
  type: 'file';
  url: string;
  mediaType: ChatImageMediaType;
  filename: string;
  providerMetadata: { deeply: { imageId: string; width: number; height: number; caption?: string } };
}

export interface ChatSummary {
  id: Id<'chats'>;
  title: string;
  courseId: string | null;
  requestId: Id<'courseRequests'> | null;
  parentChatId: Id<'chats'> | null;
  updatedAt: number;
}

export type ChatCourseKind = Infer<typeof chatCourseKind>;

export type CourseChatOpening = Infer<typeof courseChatOpening>;

export interface ChatCourseState {
  kind: ChatCourseKind;
  status: CourseCardStatus;
  modules: CourseModuleProgress | null;
  conceptsPassed: number;
  accent: string | null;
}

export interface MasteryResultRow {
  lastResult: 'pass' | 'fail';
}

export interface ChatListRow extends ChatSummary {
  course: ChatCourseState | null;
}

export interface SubCourseListRow extends ChatListRow {
  topic: string;
}

export interface ChatWithMessages {
  chat: ChatSummary;
  messages: UIMessage[];
}

export type ChatDiagram = z.infer<typeof drawDiagramInput>;

export type DrawDiagramOutcome = { kind: 'drawn' } | { kind: 'rejected'; problems: string[] };

export type ChatChart = z.infer<typeof drawChartInput>;

export type ChatTable = z.infer<typeof drawTableInput>;

export type ChatTableCell = ChatTable['rows'][number][number];

export interface DrawableDiagramNode {
  id: string;
  label: string;
  sub?: string;
  tone?: FlowNode['tone'];
  column?: number;
  row?: number;
}

export interface DrawableDiagram {
  title: string;
  caption?: string;
  nodes: DrawableDiagramNode[];
  edges: FlowEdge[];
  steps: FlowStep[];
}

export interface DiagramCell {
  column: number;
  row: number;
}

export type DiagramPlacement = Map<string, DiagramCell>;

export interface DiagramColumns {
  nodeWidth: number;
  gap: number;
}

export interface DiagramFrame {
  width: number;
  sideMargin: number;
  topMargin: number;
}

export interface DiagramArrangement {
  placement: DiagramPlacement;
  splitCount: number;
  isRearranged: boolean;
}

export interface ChatDiagramLayout {
  nodes: FlowNode[];
  width: number;
  height: number;
}

export interface ShowCoursesOutcome {
  kind: 'listed';
  filter: CourseCardFilter;
  count: number;
}

export interface UrlProbe {
  status?: number;
  error?: string;
}

export interface WebFetchOptions {
  fetchResponse: typeof fetch;
  timeoutMs: number;
  method?: 'GET' | 'HEAD';
  accept?: string;
}

export interface ProtectedResourceMetadata {
  resource: string;
  authorization_servers: string[];
  scopes_supported: string[];
  bearer_methods_supported: string[];
  resource_name: string;
}

export type McpAccessTokenCheck =
  | { status: 'active'; userId: string; clientId: string; scopes: string[]; audience: unknown }
  | { status: 'inactive' };

export interface ConnectedAppView {
  clientId: string;
  name: string;
  scopes: string[];
  connectedAt: number;
}

export interface OAuthConsentRow {
  clientId: string;
  userId?: string | null;
  scopes: string[];
  createdAt: Date | number;
}

export interface OAuthClientRow {
  clientId: string;
  name?: string | null;
}

export type QuizAttemptAnswer = Infer<typeof quizAttemptAnswer>;

export type ConceptScore = Infer<typeof conceptScore>;

export type QuizChoice = Infer<typeof quizChoice>;

export type ChatMemory = Infer<typeof chatMemory>;

export interface QuizQuestion {
  id: string;
  sectionId: string;
  sectionTitle: string;
  conceptId: string;
  question: string;
  options: string[];
  answer: number;
  explain: string;
}

export type QuizScoring =
  | {
      kind: 'scored';
      answers: QuizAttemptAnswer[];
      scoreByConcept: Record<string, ConceptScore>;
      correct: number;
      total: number;
    }
  | { kind: 'rejected'; problem: string };

export type QuizSubmitResult =
  | { status: 'submitted'; attemptId: string; correct: number; total: number }
  | { status: 'auth' }
  | { status: 'invalid'; message: string };

export interface QuizReviewItem {
  questionId: string;
  question: string;
  pickedLetter: string;
  pickedAnswer: string;
  correctLetter: string;
  correctAnswer: string;
  isCorrect: boolean;
  explain: string;
  sectionId: string;
  sectionTitle: string;
}

export interface QuizReviewSection {
  sectionId: string;
  sectionTitle: string;
}

export interface QuizReview {
  attemptId: string;
  courseId: string;
  moduleId: string;
  moduleNumber: number;
  moduleTitle: string;
  correct: number;
  total: number;
  summary: string;
  items: QuizReviewItem[];
  reread: QuizReviewSection[];
}

export interface QuizAttemptView {
  attemptId: string;
  courseId: string;
  moduleId: string;
  answers: QuizAttemptAnswer[];
}

export interface QuizReviewStatus {
  isReviewing: boolean;
}

export interface QuizResult {
  moduleId: string;
  correct: number;
  total: number;
  completedAt: number;
  answers: QuizAttemptAnswer[];
}

export interface ExplainBackPrompt {
  subjectId: string;
  courseId: string;
  moduleId: string;
  moduleNumber: number;
  moduleTitle: string;
  conceptId: string;
  prompt: string;
  rubric: string[];
}

export interface ExplainBackPointView {
  point: string;
  isMet: boolean;
  note: string;
}

export type ExplainBackGradeView =
  | { status: 'graded'; isPass: boolean; conceptId: string; points: ExplainBackPointView[] }
  | { status: 'problem'; message: string };

export type ExplainBackPostResult = { status: 'posted' } | { status: 'auth' } | { status: 'invalid'; message: string };

export interface PanePosition {
  courseId: string;
  moduleId: string;
  sectionId: string;
}

export interface StoredChatRow {
  id: string;
  role: 'user' | 'assistant';
  parts: unknown[];
  createdAt: number;
}

export interface ContextPart {
  name: string;
  characters: number;
  isTrimmed: boolean;
  images?: number;
}

export interface TurnImage {
  imageId: string;
  storageId: Id<'_storage'>;
  mediaType: ChatImageMediaType;
  caption?: string;
}

export interface ChatImageContent {
  imageId: string;
  mediaType: ChatImageMediaType;
  bytes: Uint8Array;
}

export interface MeasuredChatRow {
  row: StoredChatRow;
  characters: number;
  images: number;
}

export interface FittedText {
  text: string;
  isTrimmed: boolean;
}

export interface ConceptActivityRecord {
  courseId: string;
  moduleId: string;
  conceptId: string;
  subjectId: string;
  detail: ConceptActivityInput;
}

export interface QuizAttemptOwnerView extends QuizAttemptView {
  chatId: string;
  ownerId: string;
}

export interface ScoredQuizAttempt {
  courseId: string;
  moduleId: string;
  answers: QuizAttemptAnswer[];
}

export interface CompletedQuizAttempt {
  moduleId: string;
  answers: QuizAttemptAnswer[];
  completedAt: number;
}

export interface ExplainBackSubject {
  courseId: string;
  moduleId: string;
  conceptId: string;
  rubric: string[];
}

export interface ExplainBackAnswer {
  chatId: string;
  subjectId: string;
  deviceId: string;
  text: string;
  imageIds: string[];
}

export type RunnableCodeLanguage = 'python' | 'javascript' | 'typescript';

export type MarkdownSegment =
  | { kind: 'prose'; text: string }
  | {
      kind: 'code';
      text: string;
      language: string;
      runnable?: RunnableCodeLanguage;
      isClosed: boolean;
      fence: string;
    };

export type CodeSegment = Extract<MarkdownSegment, { kind: 'code' }>;
export type RunnableLanguage = NonNullable<Extract<Block, { type: 'code' }>['runnable']>;

export interface SandboxHostCallbacks {
  write: (stream: 'stdout' | 'stderr', text: string) => void;
  schedule: (timerID: number, delay: number) => void;
}

export interface CodeSampleRulesInput {
  pack: ModulePack;
  earlierPacks: ModulePack[];
  isClosingModule: boolean;
}

export interface CodeSample {
  language: RunnableLanguage;
  code: string;
}

export interface CodeSampleRun {
  stdout: string;
  stderr: string;
  errorLine?: string;
}

export interface CodeLogicStatement {
  start: number;
  end: number;
  isDefinition: boolean;
}

export interface CodeLogicDefinition {
  name: string;
  qualifiedName: string;
  start: number;
  end: number;
}

export interface JavaScriptDeclaration extends CodeLogicDefinition {
  kind: 'class' | 'function' | 'method' | 'variable';
  endOffset: number;
  initializer?: { startOffset: number; endOffset: number };
}

export interface JavaScriptStatement extends CodeLogicStatement {
  startOffset: number;
}

export interface JavaScriptSyntax {
  statements: JavaScriptStatement[];
  declarations: JavaScriptDeclaration[];
}

export interface CodeLogicEvent {
  step: number | null;
  kind: 'call' | 'return' | 'change';
  from: string | null;
  to: string;
  method: string | null;
}

export interface CodeLogicHoldResult {
  step: number;
  position: number;
  isTrue: boolean;
  error?: string;
}

export interface CodeLogicRunReport {
  events: CodeLogicEvent[];
  holds: CodeLogicHoldResult[];
  dataParties: string[];
  statements?: CodeLogicStatement[];
  definitions?: CodeLogicDefinition[];
  error?: string;
}

export interface CodeLogicTrace extends CodeLogicRunReport {
  block: number;
  language: string;
  statements: CodeLogicStatement[];
  definitions: CodeLogicDefinition[];
  stepPrints: string[];
}

export interface CodeLogicPlanStep {
  lines: [number, number][];
  holds: { position: number; check: string }[];
}

export interface CodeLogicPlanParty {
  id: string;
  identifier: string;
  isTopLevel: boolean;
}

export interface CodeLogicPlan {
  code: string;
  steps: CodeLogicPlanStep[];
  parties: CodeLogicPlanParty[];
}

export interface CodeLogicVersion {
  block: number;
  where: string;
  language: string;
  runnable?: RunnableLanguage;
  code: string;
  logic: CodeLogic;
}

export interface PyodideStreamOptions {
  batched: (text: string) => void;
}

export interface PyodideLoadOptions {
  messageCallback?: (message: string) => void;
  errorCallback?: (message: string) => void;
}

export interface PyodideRuntime {
  setStdin(options: { error: boolean }): void;
  setStdout(options: PyodideStreamOptions): void;
  setStderr(options: PyodideStreamOptions): void;
  toPy(pythonValue: unknown): unknown;
  runPython(code: string, options?: { globals?: unknown }): unknown;
  runPythonAsync(code: string, options?: { globals?: unknown }): Promise<unknown>;
  loadPackage(names: string | string[], options?: PyodideLoadOptions): Promise<unknown>;
  loadPackagesFromImports(code: string, options?: PyodideLoadOptions): Promise<unknown>;
}

export interface PyodideModule {
  loadPyodide: (options: { indexURL: string }) => Promise<PyodideRuntime>;
}

export type PythonWorkerMessage =
  | { kind: 'output'; stream: 'stdout' | 'stderr'; text: string }
  | { kind: 'started' }
  | { kind: 'finished' }
  | { kind: 'raised'; message: string }
  | { kind: 'loadFailed'; message: string };

export interface PythonSession {
  run: (code: string) => Promise<CodeSampleRun>;
}

export interface PythonFailure {
  traceback: string;
  errorLine: string;
}

export interface TranscriptionHints {
  prompt: string;
  keywords: string[];
}

export interface RealtimeTranscriptionSession {
  type: 'transcription';
  audio: {
    input: {
      noise_reduction: { type: 'near_field' | 'far_field' };
      turn_detection: null;
      transcription: { model: string; prompt?: string; keywords?: string[] };
    };
  };
}

export interface RealtimeClientSecretRequest {
  expires_after: { anchor: 'created_at'; seconds: number };
  session: RealtimeTranscriptionSession;
}

export interface TranscriptionCourse {
  title: string;
  terms: string[];
}

export interface StoredModulePack {
  status: string;
  pack?: unknown;
}

export interface AnswerMoveCounts {
  quickCheckAnswers: number;
  conceptActivity: number;
  quizAttempts: number;
  duplicatesRemoved: number;
}

export type PackReplacement =
  | { status: 'replace' }
  | { status: 'unknownModule' }
  | { status: 'moduleNotReady' }
  | { status: 'invalidPack'; problems: string[] }
  | { status: 'differentModule'; storedId: string; givenId: string };

export interface RetiredCourse {
  id: string;
  topic: string;
  pack: CoursePack;
  map: ConceptMap;
  checkIdRenames: Record<string, string>;
}

export interface CourseLearner {
  ownerId: string;
  deviceId: string;
}

export interface ConvertedCourse {
  retiredCourseId: string;
  learnerCourseId: string;
  slug: string;
  chatId: Id<'chats'>;
}

export interface RetiredCourseUse {
  chats: Doc<'chats'>[];
  progressRows: Doc<'progress'>[];
  masteryRows: Doc<'mastery'>[];
  activityRows: Doc<'conceptActivity'>[];
  answerRows: Doc<'quickCheckAnswers'>[];
  askRows: Doc<'asks'>[];
  subCourseRequests: Doc<'courseRequests'>[];
  subCourses: Doc<'courses'>[];
}

export type ServerBuildOutcome =
  | { kind: 'started'; courseId: Id<'courses'>; slug: string }
  | { kind: 'deferred'; retryAfterMs: number }
  | { kind: 'claimed' }
  | { kind: 'missing' };

export type CoursePickup =
  | { kind: 'waitingForClaude'; serverBuildAt: number | null }
  | { kind: 'builtByDeeply' }
  | { kind: 'writingBrief' };

export interface FlowNode {
  id: string;
  label: string;
  sub?: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  labelLines?: string[];
  subLines?: string[];
  tone?: 'yellow' | 'red' | 'purple' | 'plain';
  code?: string[];
}

export type FlowLayoutNode = Omit<FlowNode, 'x' | 'y'> & { x?: number; y?: number; col?: number; row?: number };

export interface FlowEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
  code?: string[];
}

export interface FlowStep {
  title: string;
  text: string;
  nodes?: string[];
  edges?: string[];
}

export type FlowSide = 'left' | 'right' | 'top' | 'bottom';

export type FlowLabelAnchor = 'start' | 'middle' | 'end';

export interface FlowPoint {
  x: number;
  y: number;
}

export interface FlowSegment {
  start: FlowPoint;
  end: FlowPoint;
}

export interface FlowBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface FlowNodeBox extends FlowBox {
  centerX: number;
  centerY: number;
}

export interface FlowBounds {
  width: number;
  height: number;
}

export interface FlowRouteCandidate {
  startSide: FlowSide;
  endSide: FlowSide;
  shape: 'elbow' | 'channel';
  channel: number;
  startOffset: number;
  endOffset: number;
}

export interface FlowPortRequest {
  key: string;
  side: FlowSide;
  farBox: FlowNodeBox;
  baseOffset: number;
  order: number;
  slot: string;
}

export interface FlowLabelPlacement {
  x: number;
  y: number;
  anchor: FlowLabelAnchor;
  lines: string[];
}

export interface FlowLabelCandidate {
  placement: FlowLabelPlacement;
  box: FlowBox;
  baseCost: number;
}

export interface FlowRouteOptions {
  joinsPlainArrows: boolean;
}

export interface RoutedFlowEdge {
  edge: FlowEdge;
  points: FlowPoint[];
  path: string;
  label: FlowLabelPlacement | null;
}

export interface DiagramShape {
  nodes: { id: string }[];
  edges: { id: string; from: string; to: string }[];
  steps: { nodes?: string[]; edges?: string[] }[];
}

export interface LabelledDiagramShape extends DiagramShape {
  nodes: { id: string; label: string }[];
  edges: { id: string; from: string; to: string; label?: string }[];
}

export type DiagramBox = Pick<FlowNode, 'id' | 'label' | 'sub'>;

export type DiagramArrow = Pick<FlowEdge, 'from' | 'to' | 'label'>;

export type FlowBlock = Extract<Block, { type: 'flow' }>;

export type CalloutBlock = Extract<Block, { type: 'callout' }>;

export type CompareBlock = Extract<Block, { type: 'compare' }>;

export type CheckBlock = Extract<Block, { type: 'check' }>;

export type KeyTerm = Extract<Block, { type: 'keyterms' }>['terms'][number];

export type TermNames = ReadonlyMap<string, string>;

export interface TitledStep {
  title: string;
  text: string;
  holds?: { claim: string }[];
}

export type CodeDiagram = NonNullable<CodeLogic['diagram']>;

export type CodeDiagramParty = CodeDiagram['parties'][number];

export type CodeDiagramMessage = CodeDiagram['messages'][number];

export type CodeDiagramPartyCode = NonNullable<CodeDiagramParty['code']>[number];

export type ReaderQuestion = NonNullable<FlowBlock['readerQuestions']>[number];

export type MeteredUsage = Infer<typeof meteredUsage>;

export type UsageRowKind = Infer<typeof usageKind>;

export type Plan = Infer<typeof plan>;

export type PaidPlan = Exclude<Plan, 'free'>;

export interface ModelPrice {
  inputMicrosPerMillion: number;
  cachedInputMicrosPerMillion: number;
  cacheWriteMicrosPerMillion: number;
  outputMicrosPerMillion: number;
}

export interface UsageCharge {
  modelCostMicros: number;
  retailMicros: number;
}

export type SpendWallet = Pick<Doc<'wallets'>, 'plan' | 'weekStartAt' | 'weekSpentMicros'>;

export type WeekSpend = Required<Pick<Doc<'wallets'>, 'weekStartAt' | 'weekSpentMicros'>>;

export type SpendDecision = { kind: 'allowed' } | { kind: 'allowance_used'; plan: Plan; resetsAt: number };

export interface RecordedUsage extends UsageCharge {
  isDuplicate: boolean;
}

export type RecordUsageInput = Infer<typeof recordUsageInput>;

export interface ChatTurnAllowance {
  decision: SpendDecision;
}

export interface SpendingSummary {
  plan: Plan;
  weeklyAllowanceMicros: number;
  weekSpentMicros: number;
  resetsAt: number;
  decision: SpendDecision;
  hasSubscription: boolean;
  claudeCoursesThisWeek: number;
}

export interface UserCost {
  userId: string;
  modelCostMicros: number;
}

export interface FreeCostSummary {
  totalModelCostMicros: number;
  activeUserCount: number;
  topUsers: UserCost[];
}

export interface CostAlertInput {
  summary: FreeCostSummary;
  thresholdMicros: number;
  dayStartAt: number;
  emailsByUser: Record<string, string>;
}

export interface CostAlertDelivery {
  apiKey: string;
  from: string;
  to: string;
}

export interface EmailMessage {
  from: string;
  to: string;
  subject: string;
  text: string;
}

export type EmailSendResult = { kind: 'sent' } | { kind: 'failed'; message: string };

export interface FreeUsagePage {
  rows: UserCost[];
  continueCursor: string;
  isDone: boolean;
}

export interface CostCheckResult {
  totalModelCostMicros: number;
  activeUserCount: number;
  sentThresholds: number[];
}

export type TurnAdmission =
  | { kind: 'admitted' }
  | { kind: 'spend'; message: string }
  | { kind: 'rate'; retryAfterMs: number };

export interface RewriteRequest {
  userId: string;
  key: string;
  source: string;
  level: 1 | 2 | 3;
  context: string;
}

export type ProfilePhotoSaveResult = { kind: 'saved'; url: string } | { kind: 'rejected'; message: string };

export type PlanOverrideResult = { kind: 'set'; plan: Plan } | { kind: 'missing' };
