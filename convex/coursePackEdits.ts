import { v } from 'convex/values';

import { internalMutation } from './_generated/server';
import { scheduleCourseIndex } from './courseSearch/indexing';
import { moveSavedCheckAnswers } from './edits/answerMoves';
import { listBlockMoves } from './lib/checkIdMoves';
import { readGeneratedLearnerCourseId, saveCourseModuleProgress } from './lib/courseCards';
import { ModulePack } from './lib/courseSchema';
import { decidePackReplacement } from './lib/modulePackReplacement';

import type { AnswerMoveCounts, PackReplacement } from './lib/types';

export const replaceModulePack = internalMutation({
  args: { courseId: v.id('courses'), moduleNumber: v.number(), pack: v.any() },
  handler: async (context, { courseId, moduleNumber, pack }): Promise<PackReplacement> => {
    const stored = await context.db
      .query('courseModules')
      .withIndex('by_course', (indexRange) => indexRange.eq('courseId', courseId).eq('n', moduleNumber))
      .unique();
    const replacement = decidePackReplacement(stored, pack);
    if (stored !== null && replacement.status === 'replace') {
      await context.db.patch(stored._id, { pack });
      await saveCourseModuleProgress(context, courseId);
      await scheduleCourseIndex(context, courseId);
    }
    return replacement;
  }
});

export const moveCheckAnswers = internalMutation({
  args: { courseId: v.id('courses'), previousPack: v.any(), nextPack: v.any(), shouldWrite: v.boolean() },
  handler: async (context, { courseId, previousPack, nextPack, shouldWrite }): Promise<AnswerMoveCounts> => {
    const course = await context.db.get(courseId);
    if (course === null) throw new Error('No course with that id');
    const before = ModulePack.parse(previousPack);
    const after = ModulePack.parse(nextPack);
    if (before.id !== after.id) throw new Error(`The packs are different modules: ${before.id} and ${after.id}`);
    return moveSavedCheckAnswers(context, {
      learnerCourseId: readGeneratedLearnerCourseId(course.slug),
      moves: listBlockMoves(before, after),
      shouldWrite
    });
  }
});
