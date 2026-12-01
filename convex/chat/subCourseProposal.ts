import { isGeneratedLearnerCourseId } from '../lib/courseCards';
import { checkSubCourseStart, NO_COURSE_PROBLEM } from '../lib/subCourses';
import { findModuleByReference } from './courseTools';

import type { ModulePack } from '../lib/courseSchema';
import type { ProposeSubCourseOutcome } from '../lib/types';
import type { CourseSource } from '../player/types';
import type { PaneModulePosition, SubCourseRequest, SubCourseSource } from './types';

function findAnchorModule(course: CourseSource, pane: PaneModulePosition | null, reference: string | undefined) {
  const named = reference ? findModuleByReference(course, reference) : undefined;
  const open = pane ? course.modules.find((pack) => pack.id === pane.moduleId) : undefined;
  return named ?? open ?? course.modules[0] ?? null;
}

function findAnchorSection(pack: ModulePack, pane: PaneModulePosition | null) {
  if (pane?.moduleId !== pack.id) return null;
  return pack.sections.find((section) => section.id === pane.sectionId) ?? null;
}

export const UNREADABLE_COURSE_PROBLEM =
  'The chat cannot read this course, so select a passage in it and pick Go deeper instead.';

export function proposeSubCourse(
  { course, pane, learnerCourseId }: SubCourseSource,
  request: SubCourseRequest
): ProposeSubCourseOutcome {
  const isUnreadableBuiltin = learnerCourseId !== null && !isGeneratedLearnerCourseId(learnerCourseId);
  if (!course && isUnreadableBuiltin) return { kind: 'rejected', problem: UNREADABLE_COURSE_PROBLEM };
  const pack = course ? findAnchorModule(course, pane, request.module) : null;
  if (!course || !pack) return { kind: 'rejected', problem: NO_COURSE_PROBLEM };
  const section = findAnchorSection(pack, pane);
  const anchor = { moduleId: pack.id, ...(section ? { sectionId: section.id } : {}) };
  const checked = checkSubCourseStart({ parentChatId: '', topic: request.topic, goal: request.goal, anchor });
  if (checked.kind === 'rejected') return checked;
  return {
    kind: 'proposed',
    topic: checked.topic,
    ...(checked.goal ? { goal: checked.goal } : {}),
    parentCourseTitle: course.title,
    anchor: checked.anchor,
    moduleNumber: pack.n,
    moduleTitle: pack.title,
    ...(section ? { sectionTitle: section.title } : {})
  };
}
