import { listModuleQuestions } from '../../convex/lib/quiz';
import { showToast } from '../engine/toast';
import { readReadingLabel } from './paneReading';
import { setPaneReading } from './turnStore';

import type { ExplainBackPostResult } from '../../convex/lib/types';
import type { ShellCourse } from '../platform/model';
import type { ChatQuoteData } from '../../convex/lib/types';
import type { AskSelection } from '../types';

const GENERATED_COURSE_PREFIX = 'g-';

const POST_FAILED_MESSAGE = "Couldn't post that to the chat. Try again.";

type PostExplainBack = (input: { chatId: string; courseId: string; subjectId: string }) => Promise<unknown>;

export function isGeneratedCourse(course: ShellCourse): boolean {
  return course.id.startsWith(GENERATED_COURSE_PREFIX);
}

export function countQuestions(course: ShellCourse, moduleId: string): number {
  const pack = course.modules.find((courseModule) => courseModule.id === moduleId)?.pack;
  return pack ? listModuleQuestions(pack).length : 0;
}

function reportPostResult(postResult: ExplainBackPostResult) {
  if (postResult.status === 'auth') showToast('Sign in to answer in the chat.');
  if (postResult.status === 'invalid') showToast(postResult.message);
}

export function postExplainBackToChat(post: PostExplainBack, chatId: string, courseId: string, subjectId: string) {
  post({ chatId, courseId, subjectId })
    .then((postResult) => reportPostResult(postResult as ExplainBackPostResult))
    .catch(() => showToast(POST_FAILED_MESSAGE));
}

export function readSelectionQuote(
  chatId: string | null,
  course: ShellCourse,
  moduleId: string,
  selection: AskSelection
): ChatQuoteData {
  const label = readReadingLabel(course, moduleId, selection.sectionId);
  const isModule = course.modules.some((courseModule) => courseModule.id === moduleId);
  if (chatId && isModule)
    setPaneReading({ chatId, position: { courseId: course.id, moduleId, sectionId: selection.sectionId }, label });
  window.getSelection()?.removeAllRanges();
  const origin = selection.isCode ? 'code' : 'course';
  const quoteLabel = [isModule ? label : '', selection.label].filter((part) => part.length > 0).join(', ');
  return { text: selection.quote, note: '', origin, label: quoteLabel };
}
