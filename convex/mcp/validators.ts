import { z } from 'zod';

import { ArticleJudgementInput, VideoJudgementInput, YouTubeID } from '../finder/validators';
import { Source } from '../lib/conceptMapSchema';
import { Challenge } from '../lib/courseSchema';
import { GOAL_MAX_LENGTH, TOPIC_MAX_LENGTH, TOPIC_MIN_LENGTH } from '../lib/courseRequests';
import { COURSE_TITLE_MAX_LENGTH, findTitleProblem, SHORT_TITLE_RULE } from '../lib/titles';

const requestId = z.string().min(1).describe('The course request id that start_course returned.');

const moduleId = z.string().min(1).describe('The module id from the concept map, for example "iterator-protocol".');

const jsonObject = z.record(z.string(), z.unknown());

export const TITLE_MAX_LENGTH = 80;
export const TAGLINE_MAX_LENGTH = 120;
export const SUMMARY_MAX_LENGTH = 600;

export const startCourseInput = z.object({
  topic: z
    .string()
    .min(TOPIC_MIN_LENGTH)
    .max(TOPIC_MAX_LENGTH)
    .describe('What the course teaches, as a short phrase. For example "Rust ownership" or "how DNS resolves a name".'),
  goal: z
    .string()
    .max(GOAL_MAX_LENGTH)
    .optional()
    .describe('What the learner wants to be able to do at the end. Pass it when the person said so.')
});

export const courseStatusInput = z.object({
  id: z.string().min(1).describe('The course request id that start_course returned.')
});

export const listCourseRequestsInput = z.object({});

const courseSlug = z.string().min(1).describe('The course slug that list_courses returned.');

export const listCoursesInput = z.object({});

export const readCourseInput = z.object({ courseSlug });

export const readCourseModuleInput = z.object({
  courseSlug,
  moduleNumber: z.number().int().min(1).describe('The module number, 1 for the first module.')
});

export const submitResearchInput = z.object({
  requestId,
  sources: z
    .array(Source)
    .min(1)
    .describe('Every page you read and kept, each with the verbatim quotes you plan to teach from.')
});

export const submitConceptMapInput = z.object({
  requestId,
  map: jsonObject.describe('The whole concept map: goal, concepts, edges, modules and sources.')
});

export const getModuleBriefInput = z.object({ requestId, moduleId });

export const submitModuleInput = z.object({
  requestId,
  moduleId,
  pack: jsonObject.describe('The written module, matching the ModulePack schema the brief gives you.'),
  submission: jsonObject.describe('Your results for every check the brief lists, in one CheckSubmission object.'),
  attempt: z.number().int().min(1).optional().describe('Which rewrite this is. The server keeps its own count.')
});

const conceptId = z.string().min(1).describe('The concept id from the concept map this media teaches.');

const keep = z.number().int().min(1).max(2).optional().describe('How many to keep. Two by default.');

export const findVideosInput = z.object({
  requestId,
  conceptId,
  searchQueries: z
    .array(z.string().min(1))
    .max(2)
    .optional()
    .describe('One or two YouTube searches. Send an empty array to vet proposedVideoIds without searching.'),
  proposedVideoIds: z.array(YouTubeID).max(20).optional().describe('Video ids you already found by browsing.'),
  publishedAfter: z.string().optional().describe('RFC 3339 time. Drops videos made before the version that matters.'),
  refresh: z.boolean().optional().describe('Ignore the cache for this concept.')
});

export const scoreVideosInput = z.object({
  requestId,
  conceptId,
  judgements: z
    .array(VideoJudgementInput)
    .min(1)
    .describe('One per video you would accept. Ids and judgements only: Deeply holds the metrics.'),
  keep
});

export const vetArticlesInput = z.object({
  requestId,
  conceptId,
  urls: z.array(z.string().min(1)).min(1).max(12).describe('Pages you found for this concept.'),
  refresh: z.boolean().optional().describe('Ignore the cache for this concept.')
});

export const scoreArticlesInput = z.object({
  requestId,
  conceptId,
  judgements: z.array(ArticleJudgementInput).min(1).describe('One per vetted page you would accept.'),
  keep
});

export const submitChallengesInput = z.object({
  requestId,
  challenges: z.array(Challenge).min(1).describe('Course-wide practice questions, each tagged with one conceptId.')
});

export const publishCourseInput = z.object({
  requestId,
  meta: z.object({
    title: z
      .string()
      .min(1)
      .max(TITLE_MAX_LENGTH)
      .refine((title) => findTitleProblem(title, COURSE_TITLE_MAX_LENGTH) === null, {
        message: SHORT_TITLE_RULE
      })
      .describe('A short name for one idea, for example "Python generators".'),
    tagline: z.string().min(1).max(TAGLINE_MAX_LENGTH).describe('One line under the title.'),
    summary: z.string().min(1).max(SUMMARY_MAX_LENGTH).describe('Two or three sentences on what the course covers.'),
    brand: jsonObject.optional().describe('A Brand object. Leave it out and Deeply picks a palette from the title.')
  })
});
