import type { LanguageModelUsage, ModelMessage, SystemModelMessage, Tool } from 'ai';
import type { z } from 'zod';

import type { ActionCtx } from '../_generated/server';
import type { ChatImageContent, ChatMemory, ContextPart, ParentCourseView } from '../lib/types';
import type { QuizAttemptView, StoredChatRow, TurnImage } from '../lib/types';
import type { MeteredUsage, UsageRowKind } from '../lib/types';
import type { CourseSource } from '../player/types';
import type { CourseEditScope } from '../edits/types';
import type { startSubCourseInput } from './validators';

export interface ChatToolContext {
  actionContext: ActionCtx;
  userId: string;
  chatId: string;
  course: CourseSource | null;
  editScope: CourseEditScope | null;
  pane: PaneModulePosition | null;
  learnerCourseId: string | null;
}

export type SubCourseSource = Pick<ChatToolContext, 'course' | 'pane' | 'learnerCourseId'>;

export type SubCourseOfferSource = SubCourseSource & Pick<ChatToolContext, 'actionContext' | 'userId'>;

export type SubCourseRequest = z.infer<typeof startSubCourseInput>;

export interface ChatCourseRequestBrief {
  topic: string;
  goal: string;
  stage: string;
}

export interface LearnerConceptState {
  conceptId: string;
  lastResult: 'pass' | 'fail';
  attempts: number;
  correct: number;
}

export interface ExplainBackGradeLine {
  conceptId: string;
  isPass: boolean;
}

export interface PaneModulePosition {
  moduleId: string;
  sectionId: string;
}

export interface SubCourseParentContext {
  course: ParentCourseView;
  goal: string;
  mastery: LearnerConceptState[];
}

export interface ChatContextInput {
  parent?: SubCourseParentContext | null;
  subCourseTopics?: string[];
  course: CourseSource | null;
  request: ChatCourseRequestBrief | null;
  pane: PaneModulePosition | null;
  mastery: LearnerConceptState[];
  attempts: QuizAttemptView[];
  explainBacks: ExplainBackGradeLine[];
  memory: ChatMemory | null;
  history: StoredChatRow[];
  images: ChatImageContent[];
}

export interface ChatContext {
  brief: string;
  situation: string;
  messages: ModelMessage[];
  parts: ContextPart[];
  summaryUntil: number | null;
}

export interface ChatPrompt {
  instructions: SystemModelMessage[];
  messages: ModelMessage[];
}

export interface ChatTextRequest {
  instructions: string | SystemModelMessage[];
  messages: ModelMessage[];
  maxOutputTokens: number;
  promptCacheKey?: string;
}

export interface ChatTurnData extends Omit<ChatContextInput, 'images'> {
  chatId: string;
  learnerCourseId: string | null;
  historyImages: TurnImage[];
}

export interface TextSegment {
  name: string;
  text: string;
}

export interface LearnerStateInput {
  source: CourseSource | null;
  parent?: SubCourseParentContext | null;
  mastery: LearnerConceptState[];
  attempts: QuizAttemptView[];
  explainBacks: ExplainBackGradeLine[];
}

export type ReadModuleOutcome =
  | { kind: 'module'; moduleNumber: number; moduleId: string; title: string; text: string }
  | { kind: 'missing'; modules: string[] };

export type CourseSearchHit =
  | {
      kind: 'section';
      score: number;
      moduleNumber: number;
      moduleId: string;
      sectionId: string;
      title: string;
      snippet: string;
    }
  | { kind: 'claim'; score: number; title: string; url: string; snippet: string };

export interface OlderTurns {
  ownerId: string;
  previousSummary: string;
  text: string;
}

export type ToolResultOutput = Awaited<ReturnType<NonNullable<Tool['toModelOutput']>>>;

export interface ModelUsageCall {
  userId: string;
  kind: UsageRowKind;
  reference: string;
  modelId?: string;
  usage: MeteredUsage;
}

export interface ChatTextResult {
  text: string;
  usage: LanguageModelUsage;
}

export interface OwnedTurnImage extends TurnImage {
  ownerId: string;
}

export interface CaptionRequest {
  image: ChatImageContent;
  attempt: number;
  ownerId: string;
}

export interface ChatOpening {
  ownerId: string;
  text: string;
}
