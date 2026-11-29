import { readModulesWritingProgress, readStageProgress, readStatusLabel, readStatusName } from './labels';

import type { ChatCourseState, CourseCardStatus } from '../../convex/lib/types';
import type { ChatRowProgress, ModulesDone } from '../types';

type BuildingStatus = Extract<CourseCardStatus, { kind: 'building' }>;

function toPercent(part: number, whole: number): number | null {
  if (whole <= 0) return null;
  return Math.round(Math.min(1, Math.max(0, part / whole)) * 100);
}

function readBuildingProgress(course: ChatCourseState, status: BuildingStatus): ChatRowProgress {
  const modulesWriting = readModulesWritingProgress(status.stage, course.modules);
  return {
    label: readStatusName(status),
    detail: modulesWriting ? `${modulesWriting.ready} of ${modulesWriting.total}` : readStatusLabel(status),
    percent: Math.round(readStageProgress(status.stepsDone, modulesWriting) * 100)
  };
}

function readReadyPercent(course: ChatCourseState, builtinModules: ModulesDone | null): number | null {
  if (course.kind === 'builtin') return builtinModules ? toPercent(builtinModules.done, builtinModules.total) : null;
  return toPercent(course.conceptsPassed, course.modules?.conceptCount ?? 0);
}

export function readChatRowProgress(course: ChatCourseState, builtinModules: ModulesDone | null): ChatRowProgress {
  const { status } = course;
  if (status.kind === 'building') return readBuildingProgress(course, status);
  if (status.kind === 'failed') return { label: readStatusName(status), detail: '', percent: null };
  const percent = readReadyPercent(course, builtinModules);
  return { label: readStatusName(status), detail: percent === null ? '' : `${percent}%`, percent };
}

const COURSE_TITLE_SUFFIX = /,\s*Deeply$/;

const FILLER_WORDS = new Set(
  'a an and about are course do does for from how in into is it me my of on the to what when why with your make'.split(
    ' '
  )
);

function readFirstCharacter(word: string): string {
  return [...word][0] ?? '';
}

export function readChatInitials(title: string): string {
  const words = title
    .replace(COURSE_TITLE_SUFFIX, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  const meaningfulWords = words.filter((word) => !FILLER_WORDS.has(word.toLowerCase()));
  const [first, second] = meaningfulWords.length > 0 ? meaningfulWords : words;
  if (!first) return '?';
  if (!second) return `${readFirstCharacter(first).toUpperCase()}${[...first].slice(1, 2).join('')}`;
  return `${readFirstCharacter(first)}${readFirstCharacter(second)}`.toUpperCase();
}

export function readChatItemLabel(title: string, course: ChatCourseState | null): string {
  return course ? `${title}, ${readStatusName(course.status).toLowerCase()}` : title;
}
