import { v } from 'convex/values';

import { mutation } from './_generated/server';
import { readOwnerId } from './chats';
import { convertRetiredCourses } from './retiredCourseRows';
import { RETIRED_COURSES } from './lib/retiredCourses/index';

import type { ConvertedCourse } from './lib/types';

const DEVICE_ID_MAX_LENGTH = 64;

export const convert = mutation({
  args: { deviceId: v.string() },
  handler: async (context, { deviceId }): Promise<ConvertedCourse[]> => {
    const ownerId = await readOwnerId(context);
    if (!ownerId || deviceId.length > DEVICE_ID_MAX_LENGTH) return [];
    return convertRetiredCourses(context, { ownerId, deviceId }, RETIRED_COURSES);
  }
});
