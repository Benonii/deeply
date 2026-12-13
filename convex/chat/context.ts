import { measureStoredMessage, toModelMessage } from '../lib/chatHistory';
import { listStoredImageParts } from '../lib/chatImages';
import { readTokenBudget, wrapInTag } from '../lib/textBudget';
import { renderCourseBrief, renderLearnerState, renderMemory } from './contextLayers';
import { renderPaneLayer, renderRequestBrief, renderSituationNote } from './contextLayers';
import { listSubCourseLines, renderAnchor, renderParentBrief } from './subCourseLayers';

import type { ModelMessage } from 'ai';
import type { ChatImageContent, ContextPart, MeasuredChatRow, StoredChatRow } from '../lib/types';
import type { ChatContext, ChatContextInput, TopicBrief } from './types';

export const CONTEXT_BUDGETS = {
  parent: readTokenBudget(2000),
  brief: readTokenBudget(4000),
  module: readTokenBudget(8000),
  state: readTokenBudget(1000),
  summary: readTokenBudget(2000),
  recentTurns: readTokenBudget(24000)
};

export const IMAGE_CHARACTERS = readTokenBudget(1600);

const CHAT_START_NOTE = '[The chat starts here.]';

function measureRow(row: StoredChatRow): MeasuredChatRow | null {
  const { characters, images } = measureStoredMessage(row);
  if (characters === 0 && images === 0) return null;
  return { row, characters: characters + images * IMAGE_CHARACTERS, images };
}

export function selectRecentTurns(history: StoredChatRow[], budget: number) {
  const kept: MeasuredChatRow[] = [];
  let used = 0;
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const row = history[index];
    const measured = row ? measureRow(row) : null;
    if (!measured) continue;
    if (kept.length > 0 && used + measured.characters > budget) break;
    kept.unshift(measured);
    used += measured.characters;
  }
  const oldestKept = kept[0]?.row ?? null;
  const olderCount = oldestKept ? history.indexOf(oldestKept) : history.length;
  const images = kept.reduce((total, entry) => total + entry.images, 0);
  return { rows: kept.map((entry) => entry.row), characters: used, images, olderCount, oldestKept };
}

export function listRecentImageIds(history: StoredChatRow[]): string[] {
  return selectRecentTurns(history, CONTEXT_BUDGETS.recentTurns).rows.flatMap((row) =>
    listStoredImageParts(row.parts).map((part) => part.imageId)
  );
}

function toModelMessages(rows: StoredChatRow[], images: ChatImageContent[]): ModelMessage[] {
  const imagesById = new Map(images.map((image) => [image.imageId, image]));
  return rows.map((row) => toModelMessage(row, imagesById)).filter((message) => message !== null);
}

function startWithUserTurn(messages: ModelMessage[]): ModelMessage[] {
  if (messages[0]?.role !== 'assistant') return messages;
  return [{ role: 'user', content: CHAT_START_NOTE }, ...messages];
}

function readSummaryUntil(input: ChatContextInput, oldestKept: StoredChatRow | null, olderCount: number) {
  if (olderCount === 0 || !oldestKept) return null;
  const coveredUntil = input.memory?.coveredUntil ?? 0;
  const hasUnsummarized = input.history.slice(0, olderCount).some((row) => row.createdAt > coveredUntil);
  return hasUnsummarized ? oldestKept.createdAt : null;
}

export function renderTopicBrief(topicBrief: TopicBrief, budget: number): string {
  const sources = topicBrief.sources.map((source) => `- ${source.title}: ${source.url}`).join('\n');
  const body = topicBrief.body.length > budget ? `${topicBrief.body.slice(0, budget)}\n[trimmed]` : topicBrief.body;
  const intro =
    'This chat holds a brief you wrote earlier, open beside the chat. Answer follow-ups from it, and search the web for anything it does not cover.';
  return wrapInTag('topic-brief', `${intro}\n\n# ${topicBrief.title}\n${body}\n\nSources:\n${sources}`);
}

function buildBrief(input: ChatContextInput) {
  if (!input.course && input.topicBrief) {
    const text = renderTopicBrief(input.topicBrief, CONTEXT_BUDGETS.brief);
    const requestText = input.request ? renderRequestBrief(input.request) : '';
    const joined = [requestText, text].filter((part) => part.length > 0).join('\n\n');
    return { text: joined, part: { name: 'topicBrief', characters: joined.length, isTrimmed: false } };
  }
  if (input.course) {
    const brief = renderCourseBrief(input.course, CONTEXT_BUDGETS.brief);
    return { text: brief.text, part: { name: 'brief', characters: brief.text.length, isTrimmed: brief.isTrimmed } };
  }
  const text = input.request ? renderRequestBrief(input.request) : '';
  return { text, part: { name: input.request ? 'request' : 'brief', characters: text.length, isTrimmed: false } };
}

function buildSubCourseLayers(input: ChatContextInput) {
  if (!input.parent) return { text: '', parts: [] };
  const parentBrief = renderParentBrief(input.parent.course, CONTEXT_BUDGETS.parent);
  const anchor = renderAnchor(input.parent);
  const parts: ContextPart[] = [
    { name: 'parent', characters: parentBrief.text.length, isTrimmed: parentBrief.isTrimmed },
    { name: 'anchor', characters: anchor.length, isTrimmed: false }
  ];
  return { text: `${parentBrief.text}\n\n${anchor}`, parts };
}

export function buildChatContext(input: ChatContextInput): ChatContext {
  const subCourse = buildSubCourseLayers(input);
  const brief = buildBrief(input);
  const pane = renderPaneLayer(input.course, input.pane, CONTEXT_BUDGETS.module);
  const state =
    input.course || input.parent
      ? renderLearnerState({ ...input, source: input.course }, CONTEXT_BUDGETS.state)
      : { text: '', isTrimmed: false };
  const memory = renderMemory(input.memory, CONTEXT_BUDGETS.summary);
  const recent = selectRecentTurns(input.history, CONTEXT_BUDGETS.recentTurns);
  const parts: ContextPart[] = [
    ...subCourse.parts,
    brief.part,
    pane.module
      ? { name: `module:${pane.module.id}`, characters: pane.module.characters, isTrimmed: pane.module.isTrimmed }
      : { name: 'module:none', characters: 0, isTrimmed: false },
    { name: 'state', characters: state.text.length, isTrimmed: state.isTrimmed },
    { name: 'summary', characters: memory.text.length, isTrimmed: memory.isTrimmed },
    { name: 'recentTurns', characters: recent.characters, isTrimmed: recent.olderCount > 0, images: recent.images }
  ];
  return {
    brief: [subCourse.text, brief.text].filter((text) => text.length > 0).join('\n\n'),
    situation: renderSituationNote([pane.text, state.text, memory.text], listSubCourseLines(input.subCourseTopics)),
    messages: startWithUserTurn(toModelMessages(recent.rows, input.images)),
    parts,
    summaryUntil: readSummaryUntil(input, recent.oldestKept, recent.olderCount)
  };
}
