import { jsonSchema, tool, zodSchema } from 'ai';

import { loadThresholds } from '../checks/load/thresholds';
import { listSchemaProblems } from '../lib/schemaProblems';
import { readGeneratedCourseSlug } from '../player/courseSource';
import { describeEditedSections } from '../edits/editText';
import { runCourseEdit } from '../edits/run';
import { summarizeChange } from '../edits/changeSummary';
import { addExampleInput, addTermInput, fixCodeSampleInput } from '../edits/validators';
import { fixQuizQuestionInput, rewriteSectionInput, splitSectionInput } from '../edits/validators';

import type { z } from 'zod';
import type { CourseEditInput, CourseEditOutcome, CourseEditScope, EditRunContext } from '../edits/types';
import type { ChatTurnData, ToolResultOutput } from './types';

const ALLOWED_TRIES = 2;

const CHECKED_NOTE =
  'The server runs the same checks a new course passes, including running code in the reader. It saves only when they pass, and the person can undo it from the card.';

const BLOCK_NUMBERS_NOTE =
  'Use the block numbers shown in the open module, or the newer ones a tool answer lists. The person does not see them.';

const WORD_LIMIT_NOTE = `A section holds at most ${loadThresholds.maxWordsPerSection} words, quiz questions included and code left out.`;

export function readCourseEditScope(turnData: ChatTurnData): CourseEditScope | null {
  const { course, learnerCourseId, pane } = turnData;
  if (!course?.map || !learnerCourseId || readGeneratedCourseSlug(learnerCourseId) === null) return null;
  return { learnerCourseId, moduleId: pane?.moduleId ?? null, sectionId: pane?.sectionId ?? null };
}

function writeRefusalMessage(triesLeft: number): string {
  if (triesLeft > 0)
    return `Nothing was saved, and nearly the same edit will fail again. Change what the notes name or make a smaller edit. Tries left: ${triesLeft}.`;
  return 'Nothing was saved and no tries are left. Do not call an edit tool again in this reply. Tell the person in one or two plain sentences what blocked the edit.';
}

export function describeOutcomeForModel(outcome: CourseEditOutcome): ToolResultOutput {
  if (outcome.kind === 'refused') return { type: 'json', value: outcome };
  const { summary, reason, change, blocksNow = '' } = outcome;
  return { type: 'json', value: { kind: 'saved', where: change.where, summary, reason, blocksNow } };
}

export function buildCourseEditTools(runContext: EditRunContext) {
  let failedTries = 0;
  const refuse = (notes: string[]): CourseEditOutcome => {
    failedTries += 1;
    const triesLeft = ALLOWED_TRIES - failedTries;
    return { kind: 'refused', notes, triesLeft, message: writeRefusalMessage(triesLeft) };
  };
  const runTool = async <Input>(
    parsed: z.ZodSafeParseResult<Input>,
    toEdit: (input: Input) => CourseEditInput
  ): Promise<CourseEditOutcome> => {
    if (failedTries >= ALLOWED_TRIES)
      return { kind: 'refused', notes: [], triesLeft: 0, message: writeRefusalMessage(0) };
    if (!parsed.success) return refuse(listSchemaProblems(parsed.error));
    const edit = toEdit(parsed.data);
    const editResult = await runCourseEdit(runContext, edit);
    if (editResult.kind === 'refused') return refuse(editResult.notes);
    failedTries = 0;
    const { editId, moduleNumber, pack, change } = editResult;
    return {
      kind: 'saved',
      summary: summarizeChange(change),
      reason: edit.input.reason,
      editId,
      moduleId: pack.id,
      moduleNumber,
      moduleTitle: pack.title,
      change,
      blocksNow: describeEditedSections(pack, change)
    };
  };
  let lastEdit: Promise<unknown> = Promise.resolve();
  const runInTurn = (run: () => Promise<CourseEditOutcome>): Promise<CourseEditOutcome> => {
    const outcome = lastEdit.then(run, run);
    lastEdit = outcome;
    return outcome;
  };
  const buildEditTool = <Input>(
    description: string,
    schema: z.ZodType<Input>,
    toEdit: (input: Input) => CourseEditInput
  ) =>
    tool({
      description: `${description} ${CHECKED_NOTE}`,
      inputSchema: jsonSchema<unknown>(() => zodSchema(schema).jsonSchema),
      execute: (input) => runInTurn(() => runTool(schema.safeParse(input), toEdit)),
      toModelOutput: ({ output }) => describeOutcomeForModel(output)
    });
  return {
    rewrite_section: buildEditTool(
      `Rewrite one section of the module open in the pane, when the person finds it confusing or wrong, or change the prompt or rubric of its explain-back. Send the whole new section. ${WORD_LIMIT_NOTE} When it needs more, call split_section first, then rewrite each part. ${BLOCK_NUMBERS_NOTE}`,
      rewriteSectionInput,
      (input) => ({ tool: 'rewrite_section', input })
    ),
    split_section: buildEditTool(
      `Move some blocks of one section of the module open in the pane, unchanged, into a new section right after it. Use it when an edit is refused because a section is too long, or when the person asks to split a section or an edit. Then change each part with its own edit, one at a time. ${BLOCK_NUMBERS_NOTE}`,
      splitSectionInput,
      (input) => ({ tool: 'split_section', input })
    ),
    add_example: buildEditTool(
      'Add a worked example, in prose or code, to a section of the module open in the pane.',
      addExampleInput,
      (input) => ({ tool: 'add_example', input })
    ),
    fix_code_sample: buildEditTool(
      'Replace one code sample of the module open in the pane, with its exact printed output when it runs in the reader.',
      fixCodeSampleInput,
      (input) => ({ tool: 'fix_code_sample', input })
    ),
    fix_quiz_question: buildEditTool(
      'Fix one quick check or module quiz question of the module open in the pane: its wording, options, right answer and explanation.',
      fixQuizQuestionInput,
      (input) => ({ tool: 'fix_quiz_question', input })
    ),
    add_term: buildEditTool(
      'Add a glossary entry for a word the course uses without defining it. The server marks its first use in the course.',
      addTermInput,
      (input) => ({ tool: 'add_term', input })
    )
  };
}
