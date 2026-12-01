'use node';

import { runJavaScriptSample } from './javascriptSampleRunner';
import { openPythonSession } from './pythonSampleRunner';

import type { CodeSample, CodeSampleRun } from './types';

export async function runCodeSamples(samples: CodeSample[]): Promise<CodeSampleRun[]> {
  const pythonSession = openPythonSession();
  const runs: CodeSampleRun[] = [];
  for (const sample of samples)
    runs.push(
      sample.language === 'python' ? await pythonSession.run(sample.code) : await runJavaScriptSample(sample.code)
    );
  return runs;
}
