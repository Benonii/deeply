import { COURSE_OWNER, LEARNER_COURSE_ID, createEditActionContext } from '../edits/courseEdits.fixture';
import { buildCourseEditTools } from './courseEditTools';

import type { CourseEditInput, CourseEditOutcome, CourseEditScope } from '../edits/types';
import type { SeededCourse } from '../edits/courseEdits.fixture';
import type { ModulePack } from '../lib/courseSchema';

export const openRunningOut: CourseEditScope = {
  learnerCourseId: LEARNER_COURSE_ID,
  moduleId: 'iterator-protocol',
  sectionId: 'running-out'
};

export const reason = 'The learner asked for this change.';

const toolCall = { toolCallId: 'call-1', messages: [] };

export function buildTools(seeded: SeededCourse, scope: CourseEditScope = openRunningOut) {
  return buildCourseEditTools({ actionContext: createEditActionContext(seeded), ownerId: COURSE_OWNER, scope });
}

type EditTools = ReturnType<typeof buildTools>;

export async function callTool<Name extends CourseEditInput['tool']>(
  tools: EditTools,
  name: Name,
  input: Extract<CourseEditInput, { tool: Name }>['input']
): Promise<CourseEditOutcome> {
  const execute = tools[name].execute as unknown as (
    input: unknown,
    options: typeof toolCall
  ) => Promise<CourseEditOutcome>;
  return execute(input, toolCall);
}

export function expectSaved(outcome: CourseEditOutcome) {
  if (outcome.kind !== 'saved') throw new Error(`Expected a saved edit, got ${outcome.notes.join(' | ')}`);
  return outcome;
}

export function expectRefused(outcome: CourseEditOutcome) {
  if (outcome.kind !== 'refused') throw new Error('Expected a refused edit');
  return outcome;
}

export function readStoredModule(seeded: SeededCourse, moduleId: string): ModulePack {
  const row = seeded.listRows('courseModules').find((candidate) => (candidate.pack as ModulePack).id === moduleId);
  return row?.pack as ModulePack;
}
