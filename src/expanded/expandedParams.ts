import { readChatPath } from '../lib/routes';
import { formatPaneModuleParameter } from '../chat/paneParams';
import { PANE_MODULE_PARAMETER } from '../chat/paneParams';

import type { ChatDrawerSeenState, CourseSection, ModuleProgress } from '../types';
import type { AnswerResult, ModuleProgressInput } from '../types';

export const CHAT_DRAWER_PARAMETER = 'chat';

const CHAT_DRAWER_OPEN_VALUE = '1';

export const CHAT_SIGN_IN_REASON = 'Sign in to chat about this course.';

export function isChatDrawerParameterOpen(drawerParameter: string | null | undefined): boolean {
  return drawerParameter === CHAT_DRAWER_OPEN_VALUE;
}

export function readChatDrawerParameter(isOpen: boolean): string | null {
  return isOpen ? CHAT_DRAWER_OPEN_VALUE : null;
}

export function readExpandedHref(pathname: string, isChatOpen: boolean): string {
  return isChatOpen ? `${pathname}?${CHAT_DRAWER_PARAMETER}=${CHAT_DRAWER_OPEN_VALUE}` : pathname;
}

export function readSectionModuleIndex(moduleIds: string[], section: CourseSection | undefined): number | null {
  if (section?.kind !== 'm') return null;
  const index = moduleIds.indexOf(section.id);
  return index >= 0 ? index : null;
}

export function readBackToChatPath(chatId: string | null, moduleIndex: number | null): string {
  if (!chatId) return '/';
  const chatPath = readChatPath(chatId);
  return moduleIndex === null
    ? chatPath
    : `${chatPath}?${PANE_MODULE_PARAMETER}=${formatPaneModuleParameter(moduleIndex)}`;
}

function isEveryAnswerPassed(answerResults: AnswerResult[]): boolean {
  return answerResults.length > 0 && answerResults.every((answerResult) => answerResult === 'pass');
}

export function readModuleProgress({
  conceptResults,
  checkResults,
  isEveryCheckListed,
  isMarkedDone
}: ModuleProgressInput): ModuleProgress {
  if (conceptResults.length > 0 && isEveryAnswerPassed(conceptResults)) return 'passed';
  if (conceptResults.length === 0 && isMarkedDone) return 'passed';
  if (conceptResults.length === 0 && isEveryCheckListed && isEveryAnswerPassed(checkResults)) return 'passed';
  return [...conceptResults, ...checkResults].some((answerResult) => answerResult !== null) ? 'started' : 'new';
}

export function isInsideCourse(courseBase: string, pathname: string): boolean {
  return pathname === courseBase || pathname.startsWith(`${courseBase}/`);
}

export const INITIAL_SEEN_STATE: ChatDrawerSeenState = { seenAt: null, wasOpen: false, version: 0 };

function readOpenedState(previous: ChatDrawerSeenState, updatedAt: number): ChatDrawerSeenState {
  const hasMissedMessages = previous.seenAt !== null && updatedAt > previous.seenAt;
  return { seenAt: updatedAt, wasOpen: true, version: previous.version + (hasMissedMessages ? 1 : 0) };
}

export function readNextSeenState(
  previous: ChatDrawerSeenState,
  updatedAt: number | undefined,
  isOpen: boolean
): ChatDrawerSeenState {
  if (updatedAt === undefined) return { ...previous, wasOpen: isOpen };
  if (previous.seenAt === null) return { ...previous, seenAt: updatedAt, wasOpen: isOpen };
  if (isOpen && !previous.wasOpen) return readOpenedState(previous, updatedAt);
  if (isOpen) return { ...previous, seenAt: updatedAt };
  return { ...previous, wasOpen: false };
}

export function isSameSeenState(first: ChatDrawerSeenState, second: ChatDrawerSeenState): boolean {
  return first.seenAt === second.seenAt && first.wasOpen === second.wasOpen && first.version === second.version;
}

export function hasUnseenMessage(state: ChatDrawerSeenState, updatedAt: number | undefined, isOpen: boolean): boolean {
  if (isOpen || updatedAt === undefined || state.seenAt === null) return false;
  return updatedAt > state.seenAt;
}

export function readChatToggleLabel(isChatOpen: boolean, hasUnseen: boolean): string {
  if (isChatOpen) return 'Close the chat';
  return hasUnseen ? 'Open the chat, new message' : 'Open the chat';
}

export function readSectionFromPath(courseBase: string, pathname: string): CourseSection | undefined {
  const match = /^\/(m|p)\/([^/]+)\/?$/.exec(pathname.slice(courseBase.length));
  if (!match?.[1] || !match[2]) return undefined;
  return { kind: match[1] === 'm' ? 'm' : 'p', id: decodeURIComponent(match[2]) };
}
