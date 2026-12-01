import { mutation, query } from './_generated/server';
import { v } from 'convex/values';
import { currentUser } from './auth';
import { quickCheckAnswerInput } from './lib/validators';

const MAXIMUM_ID_LENGTH = 64;
const MAXIMUM_CHECK_ID_LENGTH = 200;
const MAXIMUM_CHOICE = 25;
const MAXIMUM_ANSWERS_PER_COURSE = 1000;

export const listCourse = query({
  args: { courseId: v.string() },
  handler: async (context, { courseId }) => {
    const user = await currentUser(context);
    if (!user) return [];
    return await context.db
      .query('quickCheckAnswers')
      .withIndex('by_user', (range) => range.eq('userId', user._id).eq('courseId', courseId))
      .take(MAXIMUM_ANSWERS_PER_COURSE);
  }
});

export const save = mutation({
  args: quickCheckAnswerInput,
  handler: async (context, input) => {
    if (input.courseId.length > MAXIMUM_ID_LENGTH || input.moduleId.length > MAXIMUM_ID_LENGTH)
      throw new Error('Invalid course or module id');
    if (input.checkId.length > MAXIMUM_CHECK_ID_LENGTH) throw new Error('Invalid check id');
    if (!Number.isInteger(input.choice) || input.choice < 0 || input.choice > MAXIMUM_CHOICE)
      throw new Error('Invalid choice');
    const user = await currentUser(context);
    if (!user) return;
    const existing = await context.db
      .query('quickCheckAnswers')
      .withIndex('by_user', (range) =>
        range.eq('userId', user._id).eq('courseId', input.courseId).eq('checkId', input.checkId)
      )
      .first();
    const row = { ...input, userId: user._id, updatedAt: Date.now() };
    if (existing) await context.db.patch(existing._id, row);
    else await context.db.insert('quickCheckAnswers', row);
  }
});
