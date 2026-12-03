'use node';

import { runJavaScriptSample } from './javascriptSampleRunner';
import { openPythonSession } from './pythonSampleRunner';
import { readThrownLine } from './javascriptRuntime';
import { stripTypeScript } from './typescriptRuntime';

import type { CodeSample, CodeSampleRun } from './types';

async function runTypeScriptSample(code: string): Promise<CodeSampleRun> {
  let javascript: string;
  try {
    javascript = stripTypeScript(code);
  } catch (error) {
    return { stdout: '', stderr: '', errorLine: readThrownLine(error) };
  }
  return runJavaScriptSample(javascript);
}

export async function runCodeSamples(samples: CodeSample[]): Promise<CodeSampleRun[]> {
  const pythonSession = openPythonSession();
  const runners: Record<CodeSample['language'], (code: string) => Promise<CodeSampleRun>> = {
    python: pythonSession.run,
    javascript: runJavaScriptSample,
    typescript: runTypeScriptSample
  };
  const runs: CodeSampleRun[] = [];
  for (const sample of samples) runs.push(await runners[sample.language](sample.code));
  return runs;
}
