import { v } from 'convex/values';

import { internalQuery } from '../_generated/server';
import { readLearnerCourseIdForChat } from '../chatCourses';
import { loadChatForOwner } from '../chats';
import { listCourseGlossary, readCourseSource } from '../player/courseSource';

import type { TranscriptionCourse } from '../lib/types';

export const read = internalQuery({
  args: { ownerId: v.string(), chatId: v.string() },
  handler: async (context, { ownerId, chatId }): Promise<TranscriptionCourse | null> => {
    const chat = await loadChatForOwner(context, ownerId, chatId);
    const courseId = chat ? await readLearnerCourseIdForChat(context, chat) : null;
    const source = courseId ? await readCourseSource(context, courseId, ownerId) : null;
    if (!source) return null;
    return { title: source.title, terms: listCourseGlossary(source).map((term) => term.term) };
  }
});
