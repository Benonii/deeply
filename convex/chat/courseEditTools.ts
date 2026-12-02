import { tool } from 'ai';

import { MAX_RETRIES } from '../checks/runner';
import { readGeneratedCourseSlug } from '../player/courseSource';
import { runCourseEdit } from '../edits/run';
import { summarizeChange } from '../edits/changeSummary';
import { addExampleInput, addTermInput, fixCodeSampleInput } from '../edits/validators';
import { fixQuizQuestionInput, rewriteSectionInput } from '../edits/validators';

import type { CourseEditInput, CourseEditOutcome, CourseEditScope, EditRunContext } from '../edits/types';
import type { ChatTurnData, ToolResultOutput } from './types';

const ALLOWED_TRIES = MAX_RETRIES + 1;

const CHECKED_NOTE =
  'The server runs the same checks a new course passes, including running code in the reader. It saves only when they pass, and the person can undo it from the card.';

export function readCourseEditScope(turnData: ChatTurnData): CourseEditScope | null {
  const { course, learnerCourseId, pane } = turnData;
  if (!course?.map || !learnerCourseId || readGeneratedCourseSlug(learnerCourseId) === null) return null;
  return { learnerCourseId, moduleId: pane?.moduleId ?? null, sectionId: pane?.sectionId ?? null };
}

function writeRefusalMessage(triesLeft: number): string {
  if (triesLeft > 0)
    return `Nothing was saved. Fix what the notes say and call the tool again. ${triesLeft} ${triesLeft === 1 ? 'try' : 'tries'} left.`;
  return 'Nothing was saved and no tries are left. Do not call an edit tool again in this reply. Tell the person in one or two plain sentences what blocked the edit.';
}

export function describeOutcomeForModel(outcome: CourseEditOutcome): ToolResultOutput {
  if (outcome.kind === 'refused') return { type: 'json', value: outcome };
  const { summary, reason, change } = outcome;
  return { type: 'json', value: { kind: 'saved', where: change.where, summary, reason } };
}

export function buildCourseEditTools(runContext: EditRunContext) {
  let failedTries = 0;
  const runTool = async (edit: CourseEditInput): Promise<CourseEditOutcome> => {
    if (failedTries >= ALLOWED_TRIES)
      return { kind: 'refused', notes: [], triesLeft: 0, message: writeRefusalMessage(0) };
    const editResult = await runCourseEdit(runContext, edit);
    if (editResult.kind === 'saved') {
      const { editId, moduleNumber, pack, change } = editResult;
      return {
        kind: 'saved',
        summary: summarizeChange(change),
        reason: edit.input.reason,
        editId,
        moduleId: pack.id,
        moduleNumber,
        moduleTitle: pack.title,
        change
      };
    }
    failedTries += 1;
    const triesLeft = ALLOWED_TRIES - failedTries;
    return { kind: 'refused', notes: editResult.notes, triesLeft, message: writeRefusalMessage(triesLeft) };
  };
  return {
    rewrite_section: tool({
      description: `Rewrite one section of the module open in the pane, when the person finds it confusing or wrong, or change the prompt or rubric of its explain-back. Send the whole new section. ${CHECKED_NOTE}`,
      inputSchema: rewriteSectionInput,
      execute: (input) => runTool({ tool: 'rewrite_section', input }),
      toModelOutput: ({ output }) => describeOutcomeForModel(output)
    }),
    add_example: tool({
      description: `Add a worked example, in prose or code, to a section of the module open in the pane. ${CHECKED_NOTE}`,
      inputSchema: addExampleInput,
      execute: (input) => runTool({ tool: 'add_example', input }),
      toModelOutput: ({ output }) => describeOutcomeForModel(output)
    }),
    fix_code_sample: tool({
      description: `Replace one code sample of the module open in the pane, with its exact printed output when it runs in the reader. ${CHECKED_NOTE}`,
      inputSchema: fixCodeSampleInput,
      execute: (input) => runTool({ tool: 'fix_code_sample', input }),
      toModelOutput: ({ output }) => describeOutcomeForModel(output)
    }),
    fix_quiz_question: tool({
      description: `Fix one quiz question of the module open in the pane: its wording, options, right answer and explanation. ${CHECKED_NOTE}`,
      inputSchema: fixQuizQuestionInput,
      execute: (input) => runTool({ tool: 'fix_quiz_question', input }),
      toModelOutput: ({ output }) => describeOutcomeForModel(output)
    }),
    add_term: tool({
      description: `Add a glossary entry for a word the course uses without defining it. The server marks its first use in the course. ${CHECKED_NOTE}`,
      inputSchema: addTermInput,
      execute: (input) => runTool({ tool: 'add_term', input }),
      toModelOutput: ({ output }) => describeOutcomeForModel(output)
    })
  };
}
