import { v } from 'convex/values';

import { internalQuery } from '../_generated/server';
import { findCoursePDF } from './files';

export const getForCourse = internalQuery({
  args: { courseId: v.id('courses') },
  handler: (context, { courseId }) => findCoursePDF(context, courseId)
});
