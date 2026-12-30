import { v } from 'convex/values';
import { z } from 'zod';

import { QUOTE_MAX_LENGTH, QUOTE_NOTE_MAX_LENGTH } from '../lib/chatParts';
import { BRIEF_MATERIAL_MAX_LENGTH, GOAL_MAX_LENGTH, TOPIC_MAX_LENGTH } from '../lib/courseRequests';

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

export const makeBriefInput = z.object({
  question: z
    .string()
    .max(TOPIC_MAX_LENGTH * 2)
    .describe('the question the brief answers, in a few plain words, like "how gear ratios work"'),
  goal: z
    .string()
    .max(GOAL_MAX_LENGTH * 2)
    .optional()
    .describe('why the person wants it, in their own words, when they said'),
  material: z
    .string()
    .max(BRIEF_MATERIAL_MAX_LENGTH)
    .optional()
    .describe(
      'only when the brief is built from material the person sent: a faithful, complete transcription of it, every value, label and formula, with unreadable parts marked [unreadable]'
    )
});

export const startSubCourseInput = z.object({
  topic: z
    .string()
    .max(TOPIC_MAX_LENGTH * 2)
    .describe('the side topic the sub-course goes deeper on, in a few words'),
  goal: z
    .string()
    .max(GOAL_MAX_LENGTH * 2)
    .optional()
    .describe('why the person wants to go deeper, in their own words, when they said'),
  module: z
    .string()
    .max(200)
    .optional()
    .describe('the module number or id the topic comes from; leave it out for the module open in the pane')
});

export const showCoursesInput = z.object({
  filter: z
    .enum(['all', 'building', 'ready'])
    .default('all')
    .describe('all for everything, building for courses still being written, ready for ones they can open')
});

export const panePosition = v.object({ courseId: v.string(), moduleId: v.string(), sectionId: v.string() });

const shortID = z.string().max(200);

export const chatImageFilePart = z.object({
  type: z.literal('file'),
  providerMetadata: z.object({ deeply: z.object({ imageId: shortID }) })
});

export const chatQuotePart = z.object({
  type: z.literal('data-quote'),
  data: z.object({
    text: z.string().trim().min(1).max(QUOTE_MAX_LENGTH),
    note: z.string().trim().max(QUOTE_NOTE_MAX_LENGTH).default(''),
    origin: z.enum(['reply', 'course', 'code']),
    messageId: shortID.optional(),
    label: z.string().max(200).optional()
  })
});

export const chatRequestBody = z.object({
  chatId: z.string().max(64).optional(),
  parentMessageId: z.string().max(64).nullish(),
  message: z.object({
    id: shortID.optional(),
    role: z.literal('user'),
    parts: z.array(z.unknown()).min(1).max(20),
    metadata: z.unknown().optional()
  }),
  pane: z.object({ courseId: shortID, moduleId: shortID, sectionId: shortID }).nullish(),
  deviceId: z.string().max(64).nullish(),
  explainBack: z.object({ subjectId: shortID }).nullish()
});

export const readModuleInput = z.object({
  module: z.string().max(200).describe('the module number, like "2", or its id'),
  courseId: z
    .string()
    .max(200)
    .optional()
    .describe("another course of theirs, as courseId from search_my_courses; leave out for this chat's course")
});

export const searchCourseInput = z.object({
  query: z.string().min(2).max(200).describe('a few words naming what to look for')
});

export const webSearchInput = z.object({
  query: z.string().min(2).max(300).describe('what to search the web for')
});

export const searchMyCoursesInput = z.object({
  query: z.string().min(2).max(300).describe('the question, or the idea to look for, in plain words')
});

const diagramID = z.string().max(60);

export const drawDiagramInput = z.object({
  title: z.string().max(120).optional().describe('what the diagram shows, in a few words'),
  caption: z.string().max(400).optional().describe('one sentence under the diagram, when it helps'),
  nodes: z
    .array(
      z.object({
        id: diagramID.optional().describe('a short id that arrows and steps use to name this box'),
        label: z.string().max(60).optional().describe('1 to 3 words'),
        sub: z.string().max(60).optional().describe('a short value, formula or example, like "A ⊕ S"'),
        column: z
          .number()
          .optional()
          .describe(
            'only when the arrangement itself carries meaning, like a map: the grid column, left to right. Leave column and row out otherwise and the boxes are arranged for you. Give both for every box or for none'
          ),
        row: z.number().optional().describe('the grid row, top to bottom; only together with column'),
        tone: z
          .enum(['yellow', 'red', 'purple', 'plain'])
          .optional()
          .describe('colour group. Leave it out for most boxes; use one colour for the boxes that matter most')
      })
    )
    .min(2)
    .max(12)
    .describe('the boxes, in reading order. 3 to 9 is best'),
  edges: z
    .array(
      z.object({
        id: diagramID.optional().describe('a short id that steps use to name this arrow'),
        from: diagramID.describe('id of the box the arrow starts at'),
        to: diagramID.describe('id of the box the arrow points to; the same box for something that repeats'),
        label: z
          .string()
          .max(60)
          .optional()
          .describe('1 to 3 words, when the arrow needs them, like "yes" and "no" after a question')
      })
    )
    .max(24)
    .optional()
    .describe('the arrows, only the ones the explanation needs. For a cycle, add the arrow back to the first box'),
  steps: z
    .array(
      z.object({
        title: z.string().max(120).optional().describe('what happens at this step, in a few words'),
        text: z.string().max(800).optional().describe('1 to 3 sentences on what happens at this step'),
        nodes: z.array(diagramID).max(12).optional().describe('ids of the boxes this step talks about'),
        edges: z.array(diagramID).max(24).optional().describe('ids of the arrows this step talks about')
      })
    )
    .max(12)
    .optional()
    .describe(
      'the walkthrough, usually 3 to 6 steps in the order things happen. Leave it out for a plain structure with nothing to walk through'
    )
});

export const CHART_SERIES_LIMIT = 4;

export const CHART_CATEGORY_LIMIT = 24;

export const drawChartInput = z.object({
  title: z.string().min(1).max(80).describe('what the chart shows, in a few words'),
  caption: z.string().max(240).optional().describe('one sentence under the chart: the source, or what to notice'),
  kind: z.enum(['line', 'bar']).describe('line for change along an ordered axis, bar for comparing separate things'),
  xAxisLabel: z.string().max(40).describe('what the horizontal axis counts, with its unit'),
  yAxisLabel: z.string().max(40).describe('what the vertical axis measures, with its unit'),
  categories: z
    .array(z.string().min(1).max(24))
    .min(2)
    .max(CHART_CATEGORY_LIMIT)
    .describe('the labels along the horizontal axis, in order'),
  series: z
    .array(
      z.object({
        name: z.string().min(1).max(32),
        values: z
          .array(z.number())
          .describe(
            'one value per category, in the same order. At most 4 significant digits. Write very small or large numbers in exponent form, like 3.2e-9'
          )
      })
    )
    .min(1)
    .max(CHART_SERIES_LIMIT)
});

export const drawTableInput = z.object({
  title: z.string().max(120).optional().describe('what the table shows, in a few words'),
  caption: z.string().max(240).optional().describe('one sentence under the table: the source, or what to notice'),
  columns: z
    .array(z.string().max(60))
    .describe(
      'the column headers, in order, 2 to 6 of them, 1 to 3 words each. The first one names what the rows are, like "Option". For pros and cons use "Option", "Pros", "Cons", or "Point", "Pros", "Cons" when there is only one option'
    ),
  rows: z
    .array(z.array(z.union([z.string().max(600), z.number(), z.null()])))
    .describe(
      'the rows, top to bottom, at most 12. Each row has one cell per column, in the same order, and its first cell is the row label. Keep a cell under 15 words. A cell can hold **bold**, `code` and [[term]] marks, but no lists or line breaks. Use null for a value you do not know, never a guess'
    )
});

export const realtimeClientSecretSchema = z.object({ value: z.string().min(1), expires_at: z.number() });

export const offerCourseInput = createCourseRequestInput;

export const offerNewChatInput = z.object({
  question: z.string().min(2).max(2000).describe("the person's question about the new subject, in their own words")
});
