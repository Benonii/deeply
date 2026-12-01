import { v } from 'convex/values';

import { internalMutation, internalQuery, mutation, query } from '../_generated/server';
import { readOwnerId } from '../chats';
import { readCourseEditView, readEditTarget, saveCourseEdit, undoCourseEdit } from './editRows';
import { courseEditTool } from './validators';

import type { CourseEditView, EditTarget, SaveEditResult, UndoEditResult } from './types';

export const readTarget = internalQuery({
  args: { ownerId: v.string(), learnerCourseId: v.string() },
  handler: (context, { ownerId, learnerCourseId }): Promise<EditTarget | null> =>
    readEditTarget(context, ownerId, learnerCourseId)
});

export const save = internalMutation({
  args: {
    ownerId: v.string(),
    courseId: v.id('courses'),
    moduleNumber: v.number(),
    basePackHash: v.string(),
    pack: v.any(),
    tool: courseEditTool,
    reason: v.string()
  },
  handler: (context, edit): Promise<SaveEditResult> => saveCourseEdit(context, edit)
});

export const read = query({
  args: { editId: v.string() },
  handler: async (context, { editId }): Promise<CourseEditView | null> => {
    const ownerId = await readOwnerId(context);
    return ownerId ? readCourseEditView(context, ownerId, editId) : null;
  }
});

export const undo = mutation({
  args: { editId: v.string() },
  handler: async (context, { editId }): Promise<UndoEditResult> => {
    const ownerId = await readOwnerId(context);
    if (!ownerId) return { kind: 'refused', note: 'Sign in to undo an edit.' };
    return undoCourseEdit(context, ownerId, editId);
  }
});
