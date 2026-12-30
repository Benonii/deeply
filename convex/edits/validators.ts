import { v } from 'convex/values';
import { z } from 'zod';
import { RunnableLanguage } from '../lib/courseSchema';

export const COURSE_EDIT_TOOLS = [
  'rewrite_section',
  'split_section',
  'add_example',
  'fix_code_sample',
  'fix_quiz_question',
  'add_term'
] as const;

export const courseEditTool = v.union(...COURSE_EDIT_TOOLS.map((tool) => v.literal(tool)));

export const courseEditStatus = v.union(v.literal('saved'), v.literal('undone'));

const PROSE_LIMIT = 3000;

const CODE_LIMIT = 4000;

const reason = z
  .string()
  .trim()
  .min(3)
  .max(200)
  .describe('one line, in plain words, on why you made this edit. The person sees it on the card');

const prose = z.string().trim().min(1).max(PROSE_LIMIT);

const sectionReference = z
  .string()
  .max(200)
  .optional()
  .describe('the section id or title. Leave it out for the section open in the pane');

const sectionTitle = z.string().trim().min(1).max(120);

const paragraphBlock = z.object({ type: z.literal('p'), text: prose });

const headingBlock = z.object({ type: z.literal('h3'), text: z.string().trim().min(1).max(200) });

const listBlock = z.object({
  type: z.literal('list'),
  ordered: z.boolean().optional(),
  items: z.array(prose).min(1).max(12)
});

const calloutBlock = z.object({
  type: z.literal('callout'),
  kind: z.enum(['insight', 'warn', 'deep', 'analogy', 'rule']),
  title: z.string().max(120).optional(),
  text: prose
});

const codeBlock = z.object({
  type: z.literal('code'),
  title: z.string().max(120).optional(),
  lang: z.string().min(1).max(30).describe('the language name, like python or javascript'),
  code: z.string().min(1).max(CODE_LIMIT),
  note: z.string().max(600).optional(),
  runnable: RunnableLanguage.optional().describe(
    'set it to run the block in the reader; then expectedOutput must be its exact output'
  ),
  expectedOutput: z.string().max(CODE_LIMIT).optional().describe('the exact text the block prints')
});

const keyTermsBlock = z.object({
  type: z.literal('keyterms'),
  terms: z
    .array(z.object({ term: z.string().min(1).max(120), def: z.string().min(1).max(600) }))
    .min(1)
    .max(12)
});

const compareBlock = z.object({
  type: z.literal('compare'),
  caption: z.string().max(240).optional(),
  head: z.array(z.string().max(120)).min(2).max(5),
  rows: z
    .array(z.array(z.string().max(400)).min(2).max(5))
    .min(1)
    .max(10)
});

const keptBlock = z.object({
  type: z.literal('keep'),
  block: z.number().int().min(1).describe('the number of a block of the old section, counted from 1, to keep as it is')
});

const revisedExplainBackBlock = z.object({
  type: z.literal('explainback'),
  block: z.number().int().min(1).describe('the number of the explain-back block of the old section, counted from 1'),
  prompt: z
    .string()
    .trim()
    .min(1)
    .max(600)
    .optional()
    .describe(
      'the new question the learner answers in their own words, one or two sentences. A full answer to it must cover every rubric point'
    ),
  rubric: z
    .array(z.string().trim().min(1).max(300))
    .min(1)
    .max(5)
    .optional()
    .describe(
      'the new points a passing answer must make, each one something a full answer to the prompt includes. The learner never sees them. Leave it out to keep the old ones'
    )
});

export const exampleBlock = z.discriminatedUnion('type', [paragraphBlock, listBlock, calloutBlock, codeBlock]);

export const sectionBlock = z.discriminatedUnion('type', [
  paragraphBlock,
  headingBlock,
  listBlock,
  calloutBlock,
  codeBlock,
  keyTermsBlock,
  compareBlock,
  keptBlock,
  revisedExplainBackBlock
]);

export const rewriteSectionInput = z.object({
  section: sectionReference,
  title: sectionTitle.optional().describe('a new section title, only when it should change'),
  blocks: z
    .array(sectionBlock)
    .min(1)
    .max(24)
    .describe(
      'the whole new section in order. Keep quiz questions, explain-backs, videos, articles and diagrams with {"type":"keep","block":N}. To change an explain-back, send {"type":"explainback","block":N} with a new prompt, rubric or both'
    ),
  reason
});

export const splitSectionInput = z.object({
  section: sectionReference,
  moveBlocks: z
    .array(z.number().int().min(1))
    .min(1)
    .describe('the numbers of the blocks to move into the new section, counted from 1. They keep their order'),
  newTitle: sectionTitle.describe('the title of the new section, which comes right after the old one'),
  reason
});

export const refusedEditOutcome = z.object({
  kind: z.literal('refused'),
  notes: z.array(z.string()).min(1)
});

export const addExampleInput = z.object({
  section: sectionReference,
  afterBlock: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe(
      'the block number in the section to insert after, counted from 1, or 0 for the top. Leave it out to add it after the last teaching block'
    ),
  blocks: z.array(exampleBlock).min(1).max(4).describe('the example: a short lead-in paragraph, then prose or code'),
  reason
});

export const fixCodeSampleInput = z.object({
  sample: z
    .number()
    .int()
    .min(1)
    .optional()
    .describe('which code block of the open module, counted from 1 in reading order. Leave it out when there is one'),
  language: z
    .string()
    .min(1)
    .max(30)
    .optional()
    .describe('which language version of the sample to fix, like python or typescript. Leave it out for the first one'),
  code: z.string().min(1).max(CODE_LIMIT),
  expectedOutput: z
    .string()
    .max(CODE_LIMIT)
    .optional()
    .describe('the exact text the fixed code prints. Required when the block runs in the reader'),
  note: z.string().max(600).optional().describe('a new note under the code, only when it should change'),
  reason
});

export const fixQuizQuestionInput = z.object({
  place: z
    .enum(['lesson', 'quiz'])
    .optional()
    .describe(
      'lesson for a quick check inside a section, quiz for a question under Module quiz. Needed only when the open module has a Module quiz section'
    ),
  question: z
    .number()
    .int()
    .min(1)
    .describe(
      "the question's number, counted from 1 in reading order: among all quick checks of the open module, or among the questions of its Module quiz"
    ),
  currentWording: z
    .string()
    .trim()
    .min(8)
    .max(200)
    .describe('the first words of that question as it reads now, so the right one is changed'),
  prompt: z.string().trim().min(1).max(600).describe('the question'),
  options: z.array(z.string().trim().min(1).max(300)).min(2).max(5),
  correctOption: z.number().int().min(1).max(5).describe('the number of the right option, counted from 1'),
  explanation: z.string().trim().min(1).max(PROSE_LIMIT).describe('why the right option is right'),
  reason
});

export const addTermInput = z.object({
  term: z.string().trim().min(2).max(80).describe('the word or phrase as the course writes it'),
  definition: z.string().trim().min(8).max(300).describe('one plain sentence that defines it'),
  reason
});
