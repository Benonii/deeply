import { PYODIDE_CDN_URL, preparePythonRun } from '../../convex/lib/pythonRuntime';
import { PYTHON_LOAD_FAILED_LINE, appendRunnerOutput, readErrorMessage } from '../../convex/lib/runnerOutput';
import { readPythonFailure } from '../../convex/lib/runnerOutput';

import type { PyodideModule, PyodideRuntime } from '../../convex/lib/types';
import type { CodeRunEvent, CodeRunRequest } from '../types';

declare function postMessage(event: CodeRunEvent): void;

let stdout = '';
let stderr = '';
let loadingRuntime: Promise<PyodideRuntime> | null = null;

function isPyodideModule(candidate: unknown): candidate is PyodideModule {
  return (
    typeof candidate === 'object' &&
    candidate !== null &&
    'loadPyodide' in candidate &&
    typeof candidate.loadPyodide === 'function'
  );
}

const loadRuntime = async (): Promise<PyodideRuntime> => {
  const moduleURL = new URL('pyodide.mjs', PYODIDE_CDN_URL).href;
  const loaded: unknown = await import(moduleURL);
  if (!isPyodideModule(loaded)) throw new Error('The Python runtime did not load from the CDN.');
  const runtime = await loaded.loadPyodide({ indexURL: PYODIDE_CDN_URL });
  runtime.setStdin({ error: true });
  runtime.setStdout({
    batched: (text) => {
      stdout = appendRunnerOutput(stdout, `${text}\n`);
    }
  });
  runtime.setStderr({
    batched: (text) => {
      stderr = appendRunnerOutput(stderr, `${text}\n`);
    }
  });
  return runtime;
};

const readRuntime = (): Promise<PyodideRuntime> => {
  if (loadingRuntime === null)
    loadingRuntime = loadRuntime().catch((error: unknown) => {
      loadingRuntime = null;
      throw error;
    });
  return loadingRuntime;
};

const runPython = async ({ runID, code }: CodeRunRequest) => {
  stdout = '';
  stderr = '';
  let runtime: PyodideRuntime;
  try {
    runtime = await readRuntime();
  } catch (error) {
    postMessage({
      kind: 'raised',
      runID,
      stdout: '',
      stderr: readErrorMessage(error),
      errorLine: PYTHON_LOAD_FAILED_LINE
    });
    return;
  }
  try {
    await preparePythonRun(runtime, code);
    postMessage({ kind: 'started' });
    await runtime.runPythonAsync(code, { globals: runtime.toPy({}) });
    postMessage({ kind: 'printed', runID, stdout, stderr });
  } catch (error) {
    const { traceback, errorLine } = readPythonFailure(error);
    postMessage({ kind: 'raised', runID, stdout, stderr: appendRunnerOutput(stderr, traceback), errorLine });
  }
};

addEventListener('message', (event: MessageEvent<CodeRunRequest>) => {
  void runPython(event.data);
});
