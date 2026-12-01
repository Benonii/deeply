import { listRunnableCodeBlocks, normalizeOutput } from '../moduleText';
import { codeRunsPrompt } from './prompt';
import { codeRunsThresholds } from './thresholds';
import type { ModulePack } from '../../lib/courseSchema';
import type { CodeRunReport } from '../submissionSchema';
import type { CheckInput, CheckModule, CheckOutcome, CheckProblem } from '../types';

function quote(text: string): string {
  const escaped = JSON.stringify(text);
  const limit = codeRunsThresholds.outputCharsInFixNote;
  return escaped.length <= limit ? escaped : `${escaped.slice(0, limit - 1)}…"`;
}

export function compareCodeRuns(pack: ModulePack, codeRunsInBrowserRuntime?: CodeRunReport[]): CheckOutcome {
  const blocks = listRunnableCodeBlocks(pack);
  if (blocks.length === 0) return { pass: true, problems: [], fixNote: '' };
  if (codeRunsInBrowserRuntime === undefined)
    return {
      pass: false,
      problems: [{ where: pack.id, message: `${blocks.length} runnable code blocks, none run in the browser runtime` }],
      fixNote: `the ${blocks.length} runnable code blocks could not be run, so submit the module again`,
      shouldBlockPublishing: true
    };
  const problems: CheckProblem[] = [];
  const notes: string[] = [];
  let hasBrokenBlock = false;
  const reported = new Map(codeRunsInBrowserRuntime.map((report) => [report.block, report]));
  for (const block of blocks) {
    const report = reported.get(block.position);
    if (report === undefined) {
      hasBrokenBlock = true;
      problems.push({ where: block.where, message: `code block ${block.position} was not run` });
      notes.push(`code block ${block.position} was not run, so its output is unverified`);
      continue;
    }
    if (report.error !== undefined && report.error.trim().length > 0) {
      hasBrokenBlock = true;
      problems.push({
        where: block.where,
        message: `code block ${block.position} fails in the browser: ${report.error.trim()}`
      });
      notes.push(
        `code block ${block.position} raises ${quote(report.error)} in the reader's ${block.lang} runtime instead of running`
      );
      continue;
    }
    if (block.expectedOutput === undefined) {
      if (!codeRunsThresholds.requireExpectedOutput) continue;
      problems.push({ where: block.where, message: `code block ${block.position} has no expectedOutput` });
      notes.push(
        `code block ${block.position} prints ${quote(report.stdout)}, the lesson says nothing it should print`
      );
      continue;
    }
    const printed = normalizeOutput(report.stdout);
    const promised = normalizeOutput(block.expectedOutput);
    if (printed === promised) continue;
    problems.push({
      where: block.where,
      message: `code block ${block.position} prints ${quote(report.stdout)}, expectedOutput says ${quote(block.expectedOutput)}`
    });
    notes.push(
      `code block ${block.position} prints ${quote(report.stdout)}, lesson says ${quote(block.expectedOutput)}`
    );
  }
  return {
    pass: problems.length === 0,
    problems,
    fixNote: notes.join('; '),
    ...(hasBrokenBlock ? { shouldBlockPublishing: true } : {})
  };
}

export const codeRunsCheck: CheckModule = {
  checkId: 'code-runs',
  version: '2.0.0',
  stage: 'code',
  prompt: codeRunsPrompt,
  run: ({ pack, codeRunsInBrowserRuntime }: CheckInput) => compareCodeRuns(pack, codeRunsInBrowserRuntime)
};
