import { toModelMessage } from '../lib/chatHistory';
import { readTokenBudget } from '../lib/textBudget';
import { renderCourseBrief, renderLearnerState, renderMemory } from './contextLayers';
import { renderPaneLayer, renderRequestBrief } from './contextLayers';

import type { ModelMessage } from 'ai';
import type { ContextPart, StoredChatRow } from '../lib/types';
import type { ChatContext, ChatContextInput } from './types';

export const CONTEXT_BUDGETS = {
  brief: readTokenBudget(4000),
  module: readTokenBudget(8000),
  state: readTokenBudget(1000),
  summary: readTokenBudget(2000),
  recentTurns: readTokenBudget(12000)
};

const CHAT_START_NOTE = '[The chat starts here.]';

export function selectRecentTurns(history: StoredChatRow[], budget: number) {
  const kept: { row: StoredChatRow; message: ModelMessage; characters: number }[] = [];
  let used = 0;
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const row = history[index];
    const message = row ? toModelMessage(row) : null;
    if (!row || !message) continue;
    const characters = String(message.content).length;
    if (kept.length > 0 && used + characters > budget) break;
    kept.unshift({ row, message, characters });
    used += characters;
  }
  const oldestKept = kept[0]?.row ?? null;
  const olderCount = oldestKept ? history.indexOf(oldestKept) : history.length;
  return { messages: kept.map((entry) => entry.message), characters: used, olderCount, oldestKept };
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

function buildBrief(input: ChatContextInput) {
  if (input.course) {
    const brief = renderCourseBrief(input.course, CONTEXT_BUDGETS.brief);
    return { text: brief.text, part: { name: 'brief', characters: brief.text.length, isTrimmed: brief.isTrimmed } };
  }
  const text = input.request ? renderRequestBrief(input.request) : '';
  return { text, part: { name: input.request ? 'request' : 'brief', characters: text.length, isTrimmed: false } };
}

export function buildChatContext(input: ChatContextInput): ChatContext {
  const brief = buildBrief(input);
  const pane = renderPaneLayer(input.course, input.pane, CONTEXT_BUDGETS.module);
  const state = input.course
    ? renderLearnerState({ ...input, source: input.course }, CONTEXT_BUDGETS.state)
    : { text: '', isTrimmed: false };
  const memory = renderMemory(input.memory, CONTEXT_BUDGETS.summary);
  const recent = selectRecentTurns(input.history, CONTEXT_BUDGETS.recentTurns);
  const parts: ContextPart[] = [
    brief.part,
    pane.module
      ? { name: `module:${pane.module.id}`, characters: pane.module.characters, isTrimmed: pane.module.isTrimmed }
      : { name: 'module:none', characters: 0, isTrimmed: false },
    { name: 'state', characters: state.text.length, isTrimmed: state.isTrimmed },
    { name: 'summary', characters: memory.text.length, isTrimmed: memory.isTrimmed },
    { name: 'recentTurns', characters: recent.characters, isTrimmed: recent.olderCount > 0 }
  ];
  return {
    brief: brief.text,
    situation: [pane.text, state.text, memory.text].filter((text) => text.length > 0).join('\n\n'),
    messages: startWithUserTurn(recent.messages),
    parts,
    summaryUntil: readSummaryUntil(input, recent.oldestKept, recent.olderCount)
  };
}
