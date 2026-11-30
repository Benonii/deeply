import { describeChart, describeDiagram } from '../chat/diagram';
import { shorten } from '../checks/moduleText';
import { describeImagePart, isStoredImagePart } from './chatImages';
import { DRAW_CHART_PART_TYPE, DRAW_DIAGRAM_PART_TYPE } from './chatParts';
import { EXPLAIN_BACK_GRADE_PART_TYPE, EXPLAIN_BACK_PART_TYPE } from './chatParts';
import { QUIZ_REVIEW_PART_TYPE, QUOTE_PART_TYPE } from './chatParts';
import { formatQuizReviewForModel } from './quizReview';

import type { ModelMessage } from 'ai';
import type { ChatChart, ChatDiagram, DrawDiagramOutcome, ExplainBackGradeView, ExplainBackPrompt } from './types';
import type { QuizReview, StoredChatRow } from './types';

const PUSHED_PART_TYPES = new Set([QUIZ_REVIEW_PART_TYPE, EXPLAIN_BACK_PART_TYPE]);

const TOOL_RESULT_PREVIEW_LENGTH = 200;

interface LoosePart {
  type?: unknown;
  text?: unknown;
  data?: unknown;
  input?: unknown;
  output?: unknown;
}

function readPartType(part: unknown): string {
  if (typeof part !== 'object' || part === null) return '';
  const type = (part as LoosePart).type;
  return typeof type === 'string' ? type : '';
}

export function isPushedMessage(parts: unknown[]): boolean {
  return parts.some((part) => PUSHED_PART_TYPES.has(readPartType(part)));
}

export function findPartOutput<Output>(parts: unknown[], type: string): Output | null {
  const part = parts.find((candidate) => readPartType(candidate) === type) as LoosePart | undefined;
  return part?.output ? (part.output as Output) : null;
}

export function isQuotePart(part: unknown): boolean {
  return readPartType(part) === QUOTE_PART_TYPE;
}

export function readQuoteText(parts: unknown[]): string | null {
  const part = parts.find((candidate) => readPartType(candidate) === QUOTE_PART_TYPE) as LoosePart | undefined;
  const quotePayload = part?.data as { text?: unknown } | undefined;
  return typeof quotePayload?.text === 'string' ? quotePayload.text : null;
}

export function buildQuotePart(text: string) {
  return { type: QUOTE_PART_TYPE, data: { text } };
}

function formatExplainBackPrompt(prompt: ExplainBackPrompt): string {
  return `Explain-back prompt for module ${prompt.moduleNumber} "${prompt.moduleTitle}", concept ${prompt.conceptId}: ${prompt.prompt}`;
}

function formatExplainBackGrade(grade: ExplainBackGradeView): string {
  if (grade.status === 'problem') return `Explain-back not marked: ${grade.message}`;
  const verdict = grade.isPass ? 'solid' : 'needs work';
  const points = grade.points.map((point) => `${point.isMet ? 'met' : 'missed'}: ${point.point}`).join('; ');
  return `Explain-back graded ${verdict} for concept ${grade.conceptId}. ${points}`;
}

function formatDrawingPart<Drawing extends ChatChart | ChatDiagram>(
  part: LoosePart,
  describe: (drawing: Drawing) => string
): string {
  const outcome = part.output as DrawDiagramOutcome | undefined;
  return outcome?.kind === 'drawn' ? describe(part.input as Drawing) : '';
}

function formatToolPart(type: string, part: LoosePart): string {
  const toolOutput = part.output;
  if (type === QUIZ_REVIEW_PART_TYPE) return formatQuizReviewForModel(toolOutput as QuizReview);
  if (type === EXPLAIN_BACK_PART_TYPE) return formatExplainBackPrompt(toolOutput as ExplainBackPrompt);
  if (type === EXPLAIN_BACK_GRADE_PART_TYPE) return formatExplainBackGrade(toolOutput as ExplainBackGradeView);
  if (type === DRAW_DIAGRAM_PART_TYPE) return formatDrawingPart(part, describeDiagram);
  if (type === DRAW_CHART_PART_TYPE) return formatDrawingPart(part, describeChart);
  const toolName = type.slice('tool-'.length);
  const preview = shorten(JSON.stringify(toolOutput ?? null), TOOL_RESULT_PREVIEW_LENGTH);
  return `[${toolName} ${JSON.stringify(part.input ?? {})} returned ${preview}]`;
}

function formatPart(part: unknown): string {
  const type = readPartType(part);
  const loose = part as LoosePart;
  if (type === 'text' && typeof loose.text === 'string') return loose.text;
  if (type === QUOTE_PART_TYPE) return `> ${readQuoteText([part]) ?? ''}`;
  if (isStoredImagePart(part)) return describeImagePart(part);
  if (type.startsWith('tool-')) return formatToolPart(type, loose);
  return '';
}

export function renderStoredMessage(row: StoredChatRow): string {
  return row.parts
    .map(formatPart)
    .filter((text) => text.trim().length > 0)
    .join('\n');
}

export function toModelMessage(row: StoredChatRow): ModelMessage | null {
  const text = renderStoredMessage(row);
  if (!text) return null;
  return { role: row.role, content: text };
}
