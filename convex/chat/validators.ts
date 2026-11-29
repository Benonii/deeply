import { v } from 'convex/values';
import { z } from 'zod';

import { GOAL_MAX_LENGTH, TOPIC_MAX_LENGTH } from '../lib/courseRequests';

export const createCourseRequestInput = z.object({
  topic: z
    .string()
    .max(TOPIC_MAX_LENGTH * 2)
    .describe('what the course should teach, in a few words'),
  goal: z
    .string()
    .max(GOAL_MAX_LENGTH * 2)
    .optional()
    .describe('why the person wants it, in their own words, when they said')
});

export const showCoursesInput = z.object({
  filter: z
    .enum(['all', 'building', 'ready'])
    .default('all')
    .describe('all for everything, building for courses still being written, ready for ones they can open')
});

export const panePosition = v.object({ courseId: v.string(), moduleId: v.string(), sectionId: v.string() });

const shortID = z.string().max(200);

export const chatRequestBody = z.object({
  chatId: z.string().max(64).optional(),
  message: z.object({
    role: z.literal('user'),
    parts: z.array(z.unknown()).min(1).max(20),
    metadata: z.unknown().optional()
  }),
  pane: z.object({ courseId: shortID, moduleId: shortID, sectionId: shortID }).nullish(),
  deviceId: z.string().max(64).nullish(),
  explainBack: z.object({ subjectId: shortID }).nullish()
});

export const readModuleInput = z.object({
  module: z.string().max(200).describe('the module number, like "2", or its id')
});

export const searchCourseInput = z.object({
  query: z.string().min(2).max(200).describe('a few words naming what to look for')
});
