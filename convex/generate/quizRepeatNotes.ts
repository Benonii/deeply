import { internal } from '../_generated/api';
import { checkQuizRepeats } from '../checks/quizRepeats/check';
import { leaveOutRepeats } from '../checks/quizRepeats/leaveOut';
import { isBlocking } from '../checks/registry';
import { ModulePack } from '../lib/courseSchema';
import { GenerationError } from './llm';

import type { Id } from '../_generated/dataModel';
import type { ActionCtx } from '../_generated/server';
import type { TrimmedModule } from '../checks/types';

export async function readFinishedModules(
  context: ActionCtx,
  courseId: Id<'courses'>,
  moduleNumber: number
): Promise<ModulePack[]> {
  const courseModules = await context.runQuery(internal.generate.state.getModules, { courseId });
  return courseModules
    .filter((courseModule) => courseModule.status === 'ready' && courseModule.n !== moduleNumber)
    .flatMap((courseModule) => ModulePack.safeParse(courseModule.pack).data ?? []);
}

export function listModuleRepeatNotes(pack: ModulePack, otherModules: ModulePack[], isLastAttempt: boolean): string[] {
  if (!isBlocking('quiz-repeats')) return [];
  const outcome = checkQuizRepeats(pack, otherModules);
  const canLeaveOut = isLastAttempt && outcome.shouldBlockPublishing !== true;
  return outcome.pass || canLeaveOut ? [] : [outcome.fixNote];
}

export function leaveOutModuleRepeats(pack: ModulePack, otherModules: ModulePack[]): TrimmedModule {
  if (!isBlocking('quiz-repeats')) return { pack, leftOut: [] };
  const trimmed = leaveOutRepeats(pack, otherModules);
  if (trimmed === null) throw new GenerationError(checkQuizRepeats(pack, otherModules).fixNote);
  return trimmed;
}
