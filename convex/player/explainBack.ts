import { v } from 'convex/values';

import { action, internalQuery } from '../_generated/server';
import { currentUser } from '../auth';
import { admitTurn } from '../chat/meter';
import { findActivity } from '../mastery';
import { readCourseSource, resolveExplainBack } from './courseSource';
import { gradeExplainBack } from './grading';

import type { GradeResult, GradeSubject } from './types';

export const readSubject = internalQuery({
  args: { courseId: v.string(), subjectId: v.string(), deviceId: v.string(), userId: v.string() },
  handler: async (context, { courseId, subjectId, deviceId, userId }): Promise<GradeSubject | null> => {
    const source = await readCourseSource(context, courseId, userId);
    const block = source ? resolveExplainBack(source, subjectId) : null;
    if (!block) return null;
    const activity = await findActivity(context, { deviceId, userId }, courseId, subjectId);
    if (activity?.detail.kind !== 'explainBack') return null;
    return { block, answer: activity.detail.text, isGraded: activity.detail.status === 'graded' };
  }
});

export const grade = action({
  args: { courseId: v.string(), subjectId: v.string(), deviceId: v.string() },
  handler: async (actionContext, { courseId, subjectId, deviceId }): Promise<GradeResult> => {
    const user = await currentUser(actionContext);
    if (!user) return { status: 'auth' };
    const admission = await admitTurn(actionContext, user._id);
    if (admission.kind === 'spend') return { status: 'spend', message: admission.message };
    if (admission.kind === 'rate') return { status: 'rate', retryAfterMs: admission.retryAfterMs };
    const outcome = await gradeExplainBack(actionContext, { courseId, subjectId, deviceId, userId: user._id });
    return outcome.result;
  }
});
