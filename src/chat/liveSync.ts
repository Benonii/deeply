import type { UIMessage } from 'ai';
import type { StoredReplyMetadata } from '../types';

export interface LiveSyncInput {
  shown: UIMessage[];
  latest: UIMessage[];
  previousLatestIds: readonly string[];
  withdrawnIds: ReadonlySet<string>;
}

function listDeletedIds(previousLatestIds: readonly string[], latestIds: ReadonlySet<string>): Set<string> {
  const firstKeptIndex = previousLatestIds.findIndex((id) => latestIds.has(id));
  if (firstKeptIndex === -1) return new Set();
  return new Set(previousLatestIds.slice(firstKeptIndex).filter((id) => !latestIds.has(id)));
}

function listUnseen(latest: UIMessage[], shownIds: ReadonlySet<string>, withdrawnIds: ReadonlySet<string>) {
  const unseen: UIMessage[] = [];
  let isInWithdrawnTurn = false;
  for (const message of latest) {
    if (message.role === 'user') isInWithdrawnTurn = withdrawnIds.has(message.id);
    if (isInWithdrawnTurn || withdrawnIds.has(message.id) || shownIds.has(message.id)) continue;
    unseen.push(message);
  }
  return unseen;
}

export function syncShownMessages({ shown, latest, previousLatestIds, withdrawnIds }: LiveSyncInput): UIMessage[] {
  const deletedIds = listDeletedIds(previousLatestIds, new Set(latest.map((message) => message.id)));
  const kept = shown.filter((message) => !deletedIds.has(message.id));
  const unseen = listUnseen(latest, new Set(kept.map((message) => message.id)), withdrawnIds);
  return kept.length === shown.length && unseen.length === 0 ? shown : [...kept, ...unseen];
}

export function recordWithdrawnIds(everShownIds: Set<string>, withdrawnIds: Set<string>, shownIds: readonly string[]) {
  const shown = new Set(shownIds);
  for (const id of everShownIds) {
    if (!shown.has(id)) withdrawnIds.add(id);
  }
  for (const id of shownIds) everShownIds.add(id);
}

function isCutOffReply(message: UIMessage): boolean {
  const metadata = message.metadata as StoredReplyMetadata | undefined;
  return metadata?.isCutOff === true;
}

function readStoredReplies(latest: UIMessage[], questionId: string): UIMessage[] {
  const questionIndex = latest.findIndex((message) => message.id === questionId);
  if (questionIndex === -1) return [];
  const following = latest.slice(questionIndex + 1);
  const nextQuestionIndex = following.findIndex((message) => message.role === 'user');
  return nextQuestionIndex === -1 ? following : following.slice(0, nextQuestionIndex);
}

export function readRecoveredMessages(shown: UIMessage[], latest: UIMessage[]): UIMessage[] | null {
  const questionIndex = shown.map((message) => message.role).lastIndexOf('user');
  const question = shown[questionIndex];
  if (!question) return null;
  const replies = readStoredReplies(latest, question.id);
  if (replies.length === 0 || replies.some(isCutOffReply)) return null;
  return [...shown.slice(0, questionIndex + 1), ...replies];
}
