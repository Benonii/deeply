import type { MouseEvent, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { z } from 'zod';
import type { Attachment, CreateAttachment, RemoteThreadListAdapter } from '@assistant-ui/react';
import type { MessageStatus } from '@assistant-ui/react';
import type { convexBetterAuth } from '@farm.js/convex/better-auth';
import type { Block, Challenge, ModulePack } from '../convex/lib/courseSchema';
import type { CodeLogic } from '../convex/lib/courseSchema';
import type { ConceptActivityDetail, ConceptActivityInput } from '../convex/lib/types';
import type { ConceptActivityRow, MasteryRow, QuickCheckAnswerRow } from '../convex/lib/types';
import type { DrawableDiagram, ChatListRow, PanePosition } from '../convex/lib/types';
import type { QuizQuestion, QuizResult } from '../convex/lib/types';
import type { SubCourseProposal } from '../convex/lib/types';
import type { CoursePageHit } from '../convex/courseSearch/types';
import type { ChatChart, ChatImageMediaType, ChatTable } from '../convex/lib/types';
import type { PaidPlan, Plan, SpendDecision, SpendingSummary as SpendingView } from '../convex/lib/types';
import type { CodeSegment } from '../convex/lib/types';
import type { CodeDiagram, CodeDiagramMessage } from '../convex/lib/types';
import type { RunnableLanguage } from '../convex/lib/types';
import type { GradeResult } from '../convex/player/types';
import type { realtimeServerEventSchema } from './lib/validators';
import type { ShellCourse, ShellModule } from './platform/model';

export interface GeneratedCourseMeta {
  title?: string;
  tagline?: string;
  summary?: string;
  brand?: unknown;
  challenges?: Challenge[];
  codeRefs?: Record<string, unknown>;
}

export interface GeneratedModuleDetails {
  id?: string;
  title?: string;
  kicker?: string;
  minutes?: number;
  summary?: string;
}

export interface PublicCourseListing {
  slug: string;
  title: string;
  tagline: string;
  kind: 'concept' | 'repo';
  brand: unknown;
  status: string;
  moduleCount: number;
  readyModules: number;
  createdAt: number;
}

export interface OwnedCourseSummary {
  slug: string;
  title: string;
  status: string;
}

export interface UntrustedBrand {
  name?: unknown;
  colors?: Record<string, unknown>;
  fonts?: Record<string, unknown>;
  shader?: { kind?: unknown; colors?: unknown };
  source?: unknown;
}

export type TraceStepState = 'done' | 'active' | 'todo' | 'failed';

export interface TraceStep {
  label: string;
  state: TraceStepState;
}

export interface CourseSection {
  kind: 'm' | 'p';
  id: string;
}

export interface ChatRouteParameters {
  id?: string;
}

export interface ChatRowProgress {
  label: string;
  detail: string;
  percent: number | null;
}

export type ChatThreadMetadata = Awaited<ReturnType<RemoteThreadListAdapter['fetch']>>;

export type ChatTitleStream = Awaited<ReturnType<RemoteThreadListAdapter['generateTitle']>>;

export interface CourseRouteParameters {
  course: string;
  module?: string;
  page?: string;
}

export type { CodeSegment };
export type { FlowBounds, FlowBox, FlowEdge } from '../convex/lib/types';
export type { FlowLabelAnchor, FlowLabelCandidate, FlowLabelPlacement } from '../convex/lib/types';
export type { FlowNode, FlowNodeBox, FlowPoint } from '../convex/lib/types';
export type { FlowPortRequest, FlowRouteCandidate, FlowSegment } from '../convex/lib/types';
export type { FlowSide, FlowStep, RoutedFlowEdge } from '../convex/lib/types';

export type ProseBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'unordered'; entries: string[] }
  | { kind: 'ordered'; entries: string[]; start: number }
  | { kind: 'table'; header: string[] | null; rows: string[][] };

export type CodeBlockData = Extract<Block, { type: 'code' }>;

export type CodeView = 'logic' | 'diagram' | 'code';

export type CodeLogicStep = CodeLogic['steps'][number];

export type CodeLineRow =
  | { kind: 'line'; number: number; step: number | null }
  | { kind: 'fold'; step: number; first: number; last: number };

export interface CodeViewChoice {
  views: CodeView[];
  rememberedView: string | null;
  logic: CodeLogic | undefined;
}

export interface CodeDiagramStep {
  step: number;
  messages: CodeDiagramMessage[];
}

export interface CodeDiagramSource {
  logic: CodeLogic;
  diagram: CodeDiagram;
  language: string;
  code: string;
}

export interface SampleCodeLine {
  number: number;
  text: string;
}

export interface SampleCodeUsage {
  step: number;
  stepNumber: number | null;
  line: number;
}

export interface SampleCodeTab {
  key: string;
  label: string;
  title: string;
  symbol: string;
  range: [number, number];
  summary: string;
  lang: string;
  lines: SampleCodeLine[];
  notes: { line: number; text: string }[];
  usages: SampleCodeUsage[];
}

export interface CodeStepPick {
  step: number | null;
  shouldScroll: boolean;
}
export type { RunnableLanguage };

export interface RunCodeBlockOptions {
  language: RunnableLanguage;
  code: string;
  onStarted: () => void;
}

export type CodeRunRequest = { kind: 'run'; runID: number; code: string };

export type CodeRunEvent =
  | { kind: 'started' }
  | { kind: 'printed'; runID: number; stdout: string; stderr: string }
  | {
      kind: 'raised';
      runID: number;
      stdout: string;
      stderr: string;
      errorLine: string;
    };

export type CodeRunState =
  | { kind: 'idle' }
  | { kind: 'booting'; startedAt: number }
  | { kind: 'running'; startedAt: number }
  | { kind: 'printed'; stdout: string; stderr: string; milliseconds: number }
  | {
      kind: 'raised';
      stdout: string;
      stderr: string;
      errorLine: string;
      milliseconds: number;
    };

export type CodeRunOutcome = Extract<CodeRunState, { kind: 'printed' | 'raised' }>;
export type ActiveCodeRunState = Exclude<CodeRunState, { kind: 'idle' }>;

export type TokenClass = 'tk-com' | 'tk-str' | 'tk-num' | 'tk-fn' | 'tk-kw' | 'tk-ctx' | 'tk-type';

export type TokenRuleKind =
  | 'comment'
  | 'string'
  | 'number'
  | 'decorator'
  | 'variable'
  | 'key'
  | 'command'
  | 'call'
  | 'word';

export interface TokenRule {
  kind: TokenRuleKind;
  pattern: RegExp;
}

export interface HighlightLanguage {
  rules: TokenRule[];
  keywords: Set<string>;
  builtins: Set<string>;
  contextNames: Set<string>;
  typeNames: Set<string>;
  colorsCapitalizedNamesAsTypes: boolean;
  isCaseInsensitive: boolean;
}

export interface CodeToken {
  text: string;
  start: number;
  className: TokenClass | null;
}

export interface TextSelection {
  text: string;
  start: number;
  end: number;
}

export interface ComposerEnterPress {
  key: string;
  hasModifier: boolean;
  isComposing: boolean;
  selection: TextSelection;
}

export interface ScriptRun {
  kind: 'plain' | 'superscript' | 'subscript';
  text: string;
  start: number;
}

export interface TextEdit {
  start: number;
  end: number;
  text: string;
  selectionStart: number;
  selectionEnd: number;
}

export type VideoBlockData = Extract<Block, { type: 'video' }>;
export type ArticleBlockData = Extract<Block, { type: 'article' }>;
export type ExplainBackBlockData = Extract<Block, { type: 'explainback' }>;

export interface LessonTerm {
  id: string;
  term: string;
  definition: string;
  moduleId: string;
  moduleNumber: number;
  moduleTitle: string;
  parentLink?: ParentTermLink | null;
}

export interface ParentModuleOutline {
  id: string;
  moduleNumber: number;
  title: string;
}

export interface ParentCourseLinks {
  base: string;
  modules: ParentModuleOutline[];
}

export interface ParentTermLink {
  href: string | null;
  moduleNumber: number | null;
  moduleTitle: string;
}

export interface CourseConcept {
  conceptId: string;
  name: string;
  moduleId: string;
}

export type ConceptStatus = 'untouched' | 'attempted' | 'passed';

export interface LessonActivity {
  conceptId: string;
  subjectId: string;
  detail: ConceptActivityInput;
}

export interface ContinueInClaudeInput {
  courseTitle: string;
  moduleTitle: string;
  quote: string;
  question: string;
  answer: string;
}

export interface AskSelection {
  quote: string;
  isCode: boolean;
  label: string;
  sectionId: string;
  top: number;
  bottom: number;
  left: number;
}

export type ExplainBackGrade = Extract<ConceptActivityDetail, { kind: 'explainBack'; status: 'graded' }>;

export interface ExplainBackStatus {
  isMarking: boolean;
  isSaved: boolean;
  grade: ExplainBackGrade | null;
  metCount: number;
}

export type MarkPhase =
  | { kind: 'idle' }
  | { kind: 'marking' }
  | { kind: 'marked' }
  | { kind: 'rewriting' }
  | { kind: 'problem'; message: string };

export type ExplainAction = 'submit' | 'mark' | 'rewrite' | 'none';

export interface LessonState {
  courseId: string;
  basePath: string;
  moduleId: string;
  terms: Map<string, LessonTerm>;
  concepts: CourseConcept[];
  masteryByConcept: Map<string, MasteryRow>;
  activityBySubject: Map<string, ConceptActivityRow>;
  quickCheckAnswers: Map<string, QuickCheckAnswerRow>;
  recordActivity: (activity: LessonActivity) => void;
  saveQuickCheckAnswer: (answer: QuickCheckChoice) => void;
  submitExplainBack: (activity: LessonActivity) => Promise<GradeResult>;
}

export type ConvexBetterAuth = ReturnType<typeof convexBetterAuth>;

export interface DesktopSessionBody {
  oneTimeToken: string;
}

export interface DesktopSignInBody {
  pairingCode: string;
}

export interface AccountProfile {
  userId: string;
  name: string;
  email: string;
  image: string | null;
}

export type { PaidPlan, Plan, SpendDecision, SpendingSummary as SpendingView } from '../convex/lib/types';

export type AllowanceUsedDecision = Extract<SpendDecision, { kind: 'allowance_used' }>;

export type WeeklyUsage = Pick<SpendingView, 'weeklyAllowanceMicros' | 'weekSpentMicros'>;

export interface PlanOffer {
  plan: PaidPlan;
  monthlyPriceCents: number;
  allowanceMultiple: number;
}

export type PlanChangeResult = { url: string } | { message: string } | { error: string };

export type BillingLinkResult = { url: string } | { error: string };

export type BillingAction = Plan | 'portal';

export type BillingOutcome = { kind: 'message'; text: string } | { kind: 'error'; text: string };

export interface AuthorizationRequestView {
  clientID: string;
  scopes: string[];
  redirectHost: string;
  isLoopbackRedirect: boolean;
}

export interface PublicOAuthClient {
  client_id: string;
  client_name?: string;
  client_uri?: string;
}

export interface OAuthRedirect {
  redirect: boolean;
  url: string;
}

export interface PaneModuleEntry {
  id: string;
  status: 'ready' | 'pending' | 'writing' | 'failed';
}

export interface PaneControl {
  activeRow: ChatListRow | undefined;
  openPane: (moduleParameter?: string) => void;
  openSection: (target: PaneSectionRequest) => void;
  isPaneOpen: boolean;
  isPaneSplit: boolean;
  closePane: () => void;
  isChatDocked: boolean;
  toggleChatDock: () => void;
  showChatDock: () => void;
  openDiagram: ((diagram: DrawableDiagram) => void) | null;
}

export interface PaneSectionRequest {
  moduleNumber: number;
  moduleId: string;
  sectionId: string;
  blockIndex?: number | null;
  isInQuiz?: boolean;
}

export interface PaneSectionTarget {
  moduleId: string;
  sectionId: string;
  blockIndex: number | null;
  isInQuiz: boolean;
  requestedAt: number;
}

export interface QuoteComposer {
  addAttachment: (attachment: CreateAttachment) => Promise<void>;
  getState: () => { attachments: readonly Attachment[] };
}

export interface ReplySelection {
  text: string;
  messageId: string;
  range: Range;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface ScreenBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface CaretPosition {
  node: Node;
  offset: number;
}

export interface SelectionHold<Selection> {
  selection: Selection | null;
  isTouch: boolean;
  isPressingActions: boolean;
  hasLostNativeSelection: boolean;
}

export type SelectionHoldEvent<Selection> =
  | { kind: 'read'; selection: Selection | null; isCollapsed: boolean }
  | { kind: 'press'; isTouch: boolean; isOnActions: boolean }
  | { kind: 'clear' };

export interface CardPlacement {
  top: number;
  left: number;
  width?: number;
}

export type SelectionCardMode = 'reply' | 'simplify';

export interface SelectionCard {
  selection: ReplySelection;
  mode: SelectionCardMode;
}

export interface RegistryCodeRequest {
  kind: 'registry';
  ids: string[];
  context: string;
  askInChat: ((selection: AskSelection) => void) | null;
}

export interface SampleCodeRequest {
  kind: 'sample';
  context: string;
  subject: string;
  path: string[];
  tabs: SampleCodeTab[];
  askInChat: ((selection: AskSelection) => void) | null;
  onShowStep: (step: number) => void;
}

export type CodeRequest = RegistryCodeRequest | SampleCodeRequest;

export interface QuizHost {
  questionCount: (moduleId: string) => number;
  openQuiz: (moduleId: string) => void;
  readResult: (moduleId: string) => QuizResult | null;
}

export interface LearningHost {
  askInChat: (selection: AskSelection) => void;
  goDeeper?: (selection: AskSelection) => void;
  postExplainBack: ((subjectId: string) => void) | null;
  quiz: QuizHost | null;
}

export interface QuizDraftInput {
  questions: QuizQuestion[];
  answers: Map<string, QuickCheckAnswerRow>;
  answeredAfter: number;
}

export type QuizSubmitState =
  | { kind: 'answering' }
  | { kind: 'sending' }
  | { kind: 'sent'; correct: number; total: number; choices: Record<string, number> }
  | { kind: 'refused'; message: string };

export interface SentMessageView {
  id?: string;
  role: string;
  parts: readonly { type: string; output?: unknown }[];
}

export interface LastMessageView {
  role: string;
  content: readonly { type: string; toolName?: string; result?: unknown }[];
}

export interface ChatTurnContext {
  pane: PanePosition | null;
  explainBack: { subjectId: string } | null;
}

export interface ShownPane {
  row: ChatListRow | undefined;
  moduleParameter: string;
}

export interface PaneRowState {
  row: ChatListRow | undefined;
  isRowLoading: boolean;
}

export type PaneIconName =
  | 'previous'
  | 'next'
  | 'expand'
  | 'close'
  | 'menu'
  | 'delete'
  | 'image'
  | 'quote'
  | 'reply'
  | 'simplify'
  | 'down'
  | 'microphone'
  | 'stop'
  | 'deeper'
  | 'plus'
  | 'camera'
  | 'send'
  | 'download';

export type CourseChatState =
  | { kind: 'offline' }
  | { kind: 'loading' }
  | { kind: 'signed-out' }
  | { kind: 'missing' }
  | { kind: 'found'; chatId: string };

export type ModuleProgress = 'passed' | 'started' | 'new';

export type AnswerResult = 'pass' | 'fail' | null;

export interface ModuleProgressInput {
  conceptResults: AnswerResult[];
  checkResults: AnswerResult[];
  isEveryCheckListed: boolean;
  isMarkedDone: boolean;
}

export interface QuickCheckAnswerInput {
  checkId?: string;
  question: string;
  optionCount: number;
}

export interface QuickCheckChoice {
  checkId: string;
  choice: number;
  isCorrect: boolean;
}

export interface ChatDrawerSeenState {
  seenAt: number | null;
  wasOpen: boolean;
  version: number;
}

export interface ExpandedChatLink {
  chat: CourseChatState;
  hasUnseen: boolean;
  threadVersion: number;
}

export interface BackToChatLink {
  href: string;
  isWaiting: boolean;
  onClick: (event: MouseEvent) => void;
}

export interface PaneLearningInput {
  chatId: string;
  course: ShellCourse;
  moduleId: string;
  isSheet: boolean;
  onOpenQuiz: (moduleId: string) => void;
  onClose: () => void;
}

export interface PaneQuizNextModule {
  id: string;
  number: number;
  title: string;
}

export interface PaneQuizInput {
  chatId: string;
  courseId: string;
  pack: ModulePack;
  latestResult: QuizResult | null;
  onSent: () => void;
}

export interface SubCourseConfirmRequest {
  chatId: string;
  proposal: SubCourseProposal;
}

export type CourseOfferDecision =
  | { kind: 'started'; requestId: string; chatId: string; isInNewChat: boolean }
  | { kind: 'declined' };

export type SubCourseDecision = { kind: 'started'; chatId: string } | { kind: 'cancelled' };

export type SubCourseStartState = { kind: 'idle' } | { kind: 'starting' } | { kind: 'problem'; message: string };

export interface SubCourseAnchorPosition {
  moduleId: string;
  sectionId: string;
}

export interface PaneReading {
  chatId: string;
  position: PanePosition;
  label: string;
}

export interface ChartValueScale {
  bottom: number;
  top: number;
  ticks: number[];
}

export interface ChartGeometry {
  plotWidth: number;
  plotHeight: number;
  plotBottom: number;
  slotWidth: number;
  scale: ChartValueScale;
  categoryCenter: (categoryIndex: number) => number;
  valueHeight: (pointValue: number) => number;
}

export interface ChartPartProps {
  chart: ChatChart;
  geometry: ChartGeometry;
  visibleSeriesIndexes: number[];
  selectedIndex: number | null;
}

export interface ChartSelectionProps {
  chart: ChatChart;
  visibleSeriesIndexes: number[];
  selectedIndex: number | null;
  onSelect: (categoryIndex: number) => void;
}

export interface DrawnTableProps {
  table: ChatTable;
}

export interface TableCellTextProps {
  text: string | null;
}

export interface TableArrowsProps {
  hasMoreBefore: boolean;
  hasMoreAfter: boolean;
  onScroll: (direction: -1 | 1) => void;
}

export interface ImageSize {
  width: number;
  height: number;
}

export interface ShrunkImage extends ImageSize {
  blob: Blob;
  mediaType: ChatImageMediaType;
}

export interface ChatImageView {
  url: string;
  alt: string;
  caption: string | null;
  size: ImageSize | null;
}

export interface ImageUploadRequest {
  uploadURL: string;
  blob: Blob;
  signal: AbortSignal;
  onProgress: (fraction: number) => void;
}

export type ComposerImageNote = { kind: 'limit'; message: string } | { kind: 'error'; message: string };

export interface ImageAttachmentQueue {
  activeAttachmentIDs: Set<string>;
  lastPreparation: Promise<unknown>;
}

export interface HorizontalBounds {
  left: number;
  right: number;
}

export type TermPopoverSide = 'below' | 'above';

export interface TermPopoverPlacementInput {
  anchor: { top: number; bottom: number; left: number };
  popoverSize: { width: number; height: number };
  bounds: HorizontalBounds;
  viewport: { width: number; height: number };
}

export interface TermPopoverPlacement {
  top: number;
  left: number;
  side: TermPopoverSide;
}

export interface TranscriptInsertion {
  text: string;
  caret: number;
  transcriptEnd: number;
}

export type VoicePhase = 'idle' | 'starting' | 'connecting' | 'recording' | 'transcribing';

export type RealtimeServerEvent = z.infer<typeof realtimeServerEventSchema>;

export interface LiveTranscriptSegment {
  id: string;
  text: string;
  isFinal: boolean;
  hasFailed: boolean;
}

export interface LiveTranscriptParts {
  text: string;
  pendingLength: number;
}

export interface LiveTextRange {
  start: number;
  end: number;
}

export interface LiveTextAnchor {
  range: LiveTextRange;
  placedSegment: string;
  hasPlaced: boolean;
}

export interface LiveTextPlacement {
  text: string;
  range: LiveTextRange;
  pendingRange: LiveTextRange;
}

export interface RealtimeConnection {
  send: (event: Record<string, unknown>) => void;
  close: () => void;
}

export interface RealtimeConnectionHandlers {
  onMessage: (message: unknown) => void;
  onClose: () => void;
}

export interface LiveSessionHandlers {
  onTranscript: (parts: LiveTranscriptParts) => void;
  onFailure: () => void;
}

export type RealtimeSecretResult =
  | { kind: 'secret'; secret: string }
  | { kind: 'refused'; message: string }
  | { kind: 'unavailable' };

export interface LiveSessionOptions extends LiveSessionHandlers {
  stream: MediaStream;
  secret: string;
}

export interface LiveSession {
  finish: () => Promise<string | null>;
  close: () => void;
}

export interface VoiceNote {
  kind: 'error' | 'limit';
  message: string;
  canRetry: boolean;
}

export interface VoiceRecording {
  stop: () => Promise<Blob>;
  cancel: () => void;
}

export interface VoiceRecordingOptions {
  onLevel: (level: number) => void;
  onLimitReached: () => void;
}

export type ChatDeleteStep = { kind: 'confirm' } | { kind: 'choose'; subCourseCount: number };

export type ChatHeaderDialog = 'rename' | 'delete';

export type ChatRename =
  | { kind: 'changed'; title: string }
  | { kind: 'unchanged' }
  | { kind: 'rejected'; problem: string };

export interface SubCourseChoiceLabels {
  question: string;
  deleteLabel: string;
  keepLabel: string;
}

export interface ChatSpot {
  paneModule: string | null;
  scrollTops: Record<string, number>;
}

export interface ReplyErrorView {
  code?: unknown;
  message?: unknown;
  statusCode?: unknown;
}

export interface StoredReplyMetadata {
  isCutOff?: unknown;
}

export interface ReplyNoticeInput {
  status: MessageStatus | undefined;
  custom: StoredReplyMetadata | undefined;
}

export type ReplyProblem = { kind: 'cut off'; message: string } | { kind: 'server'; message: string };

export interface ChatPage {
  title: string;
  content: ReactNode;
}

export type CourseFilter = 'all' | 'started' | 'fresh' | 'finished';

export type CourseSort = 'opened' | 'progress' | 'name';

export interface CourseEntry {
  row: ChatListRow;
  subCourses: ChatListRow[];
}

export interface ShownCourseEntry extends CourseEntry {
  visibleSubCourses: ChatListRow[];
  hasSubCourseMatch: boolean;
}

export interface CourseOption<Key extends string> {
  key: Key;
  label: string;
}

export interface SnippetPart {
  text: string;
  isMatch: boolean;
}

export type CourseHitsStatus = 'idle' | 'searching' | 'searched' | 'rateLimited' | 'failed';

export interface CourseHitsState {
  hits: CoursePageHit[];
  status: CourseHitsStatus;
}

export interface FinishedCourseSearch {
  query: string;
  hitsState: CourseHitsState;
}

export type ShortcutID =
  | 'new-chat'
  | 'open-palette'
  | 'toggle-sidebar'
  | 'show-shortcuts'
  | 'toggle-course'
  | 'toggle-chat'
  | 'next-module'
  | 'previous-module'
  | 'toggle-resources';

export type ShortcutPlace = 'Anywhere' | 'In a course';

export interface Shortcut {
  id: ShortcutID;
  key: string;
  label: string;
  place: ShortcutPlace;
  worksWithShift?: boolean;
}

export type ShortcutKeyPress = Pick<
  KeyboardEvent,
  'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey' | 'isComposing'
>;

export type ShortcutHandlers = Partial<Record<ShortcutID, (() => void) | undefined>>;

export interface PaletteEntry {
  id: string;
  title: string;
  Icon: LucideIcon;
  detail?: string;
  keywords?: string;
  shortcutID?: ShortcutID;
  run: () => void;
}

export interface PaletteGroup {
  title: string;
  entries: PaletteEntry[];
}

export interface PaletteCourse {
  modules: ShellModule[];
  moduleIndex: number | null;
  onOpenModule: (index: number) => void;
}

export interface ToastOptions {
  isTip?: boolean;
}

export interface ShownToast extends ToastOptions {
  message: string;
}

export type PhoneAppRequest =
  | { action: 'theme'; choice: 'light' | 'dark' | 'system' }
  | { action: 'open-browser'; path: string }
  | { action: 'save-text'; fileName: string; text: string };
