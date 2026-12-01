import type { CodeSample, CodeSampleRun } from '../../lib/types';
import type { CodeRunReport } from '../submissionSchema';
import type { RunnableCodeBlock } from '../types';

export function listCodeSamples(blocks: RunnableCodeBlock[]): CodeSample[] {
  return blocks.map((block) => ({ language: block.lang, code: block.code }));
}

export function toCodeRunReports(blocks: RunnableCodeBlock[], runs: CodeSampleRun[]): CodeRunReport[] {
  return blocks.map((block, index) => {
    const run = runs[index];
    if (run === undefined) return { block: block.position, stdout: '', error: 'the browser runtime returned no run' };
    return {
      block: block.position,
      stdout: run.stdout,
      ...(run.errorLine === undefined ? {} : { error: run.errorLine })
    };
  });
}
