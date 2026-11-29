import { useSyncExternalStore } from 'react';

import type { ExplainBackPrompt } from '../../convex/lib/types';
import type { ChatTurnContext, PaneReading, SentMessageView } from '../types';

const EXPLAIN_BACK_PART_TYPE = 'tool-explain_back';

let paneReading: PaneReading | null = null;

let dismissedExplainBack: string | null = null;

const listeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function isSameReading(left: PaneReading | null, right: PaneReading) {
  if (!left) return false;
  const { position } = left;
  return (
    left.chatId === right.chatId &&
    left.label === right.label &&
    position.courseId === right.position.courseId &&
    position.moduleId === right.position.moduleId &&
    position.sectionId === right.position.sectionId
  );
}

export function setPaneReading(next: PaneReading) {
  if (isSameReading(paneReading, next)) return;
  paneReading = next;
  notifyListeners();
}

export function dismissExplainBack(subjectId: string | null) {
  dismissedExplainBack = subjectId;
}

function readPromptSubject(message: SentMessageView | undefined): string | null {
  if (message?.role !== 'assistant') return null;
  const part = message.parts.find((candidate) => candidate.type === EXPLAIN_BACK_PART_TYPE);
  const subjectId = (part?.output as ExplainBackPrompt | undefined)?.subjectId ?? null;
  return subjectId && subjectId !== dismissedExplainBack ? subjectId : null;
}

export function readTurnContext(chatId: string | undefined, messages: readonly SentMessageView[]): ChatTurnContext {
  const pane = paneReading && paneReading.chatId === chatId ? paneReading.position : null;
  const subjectId = readPromptSubject(messages.at(-2));
  return { pane, explainBack: subjectId ? { subjectId } : null };
}

export function usePaneReading(chatId: string | undefined): PaneReading | null {
  const reading = useSyncExternalStore(subscribe, () => paneReading);
  return reading && reading.chatId === chatId ? reading : null;
}
