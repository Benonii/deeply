import { v } from 'convex/values';

import { internalQuery, mutation } from './_generated/server';
import { currentUser } from './auth';
import { readLearnerCourseIdForChat } from './chatCourses';
import { loadChatForOwner, saveMessage } from './chats';
import { EXPLAIN_BACK_PART_TYPE } from './lib/chatParts';
import { findModule, readCourseSource, readSubjectModuleId } from './player/courseSource';
import { resolveExplainBack } from './player/courseSource';

import type { UIMessage } from 'ai';
import type { ExplainBackPostResult, ExplainBackPrompt, ExplainBackSubject } from './lib/types';

const NOT_FOUND_MESSAGE = 'That explain-back is not in this course.';

export const post = mutation({
  args: { chatId: v.string(), courseId: v.string(), subjectId: v.string() },
  handler: async (context, { chatId, courseId, subjectId }): Promise<ExplainBackPostResult> => {
    const user = await currentUser(context);
    if (!user) return { status: 'auth' };
    const chat = await loadChatForOwner(context, String(user._id), chatId);
    if (!chat || (await readLearnerCourseIdForChat(context, chat)) !== courseId)
      return { status: 'invalid', message: NOT_FOUND_MESSAGE };
    const source = await readCourseSource(context, courseId, String(user._id));
    const block = source ? resolveExplainBack(source, subjectId) : null;
    const pack = source ? findModule(source, readSubjectModuleId(subjectId)) : null;
    if (!block || !pack) return { status: 'invalid', message: NOT_FOUND_MESSAGE };
    const prompt: ExplainBackPrompt = {
      subjectId,
      courseId,
      moduleId: pack.id,
      moduleNumber: pack.n,
      moduleTitle: pack.title,
      conceptId: block.conceptId,
      prompt: block.prompt,
      rubric: block.rubric
    };
    const part = {
      type: EXPLAIN_BACK_PART_TYPE,
      toolCallId: `explain-back-${Date.now()}`,
      state: 'output-available',
      input: { subjectId },
      output: prompt
    };
    await saveMessage(context, chat._id, { role: 'assistant', parts: [part] as UIMessage['parts'] });
    return { status: 'posted' };
  }
});

export const readSubjectForChat = internalQuery({
  args: { ownerId: v.string(), chatId: v.string(), subjectId: v.string() },
  handler: async (context, { ownerId, chatId, subjectId }): Promise<ExplainBackSubject | null> => {
    const chat = await loadChatForOwner(context, ownerId, chatId);
    const courseId = chat ? await readLearnerCourseIdForChat(context, chat) : null;
    const source = courseId ? await readCourseSource(context, courseId, ownerId) : null;
    const block = source ? resolveExplainBack(source, subjectId) : null;
    if (!courseId || !block) return null;
    return { courseId, moduleId: readSubjectModuleId(subjectId), conceptId: block.conceptId, rubric: block.rubric };
  }
});
