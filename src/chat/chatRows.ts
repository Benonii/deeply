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
