import { PANE_MODULE_PARAMETER } from '../chat/paneParams';
import { readChatPath } from '../lib/routes';

import type { ConvertedCourse } from '../../convex/lib/types';

export const HOME_PATH = '/';

export function readRetiredCourseRedirect(converted: ConvertedCourse[], courseId: string, moduleId?: string): string {
  const course = converted.find((candidate) => candidate.retiredCourseId === courseId);
  if (!course) return HOME_PATH;
  const chatPath = readChatPath(course.chatId);
  return moduleId ? `${chatPath}?${PANE_MODULE_PARAMETER}=${encodeURIComponent(moduleId)}` : chatPath;
}
