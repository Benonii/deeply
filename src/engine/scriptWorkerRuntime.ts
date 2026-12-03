import { formatLoggedValues, readThrownLine, wrapJavaScriptSample } from '../../convex/lib/javascriptRuntime';
import { appendRunnerOutput } from '../../convex/lib/runnerOutput';

import type { CodeRunEvent, CodeRunRequest } from '../types';

declare function postMessage(event: CodeRunEvent): void;

let stdout = '';
let stderr = '';

const writeStdout = (...loggedValues: unknown[]) => {
  stdout = appendRunnerOutput(stdout, formatLoggedValues(loggedValues));
};

const writeStderr = (...loggedValues: unknown[]) => {
  stderr = appendRunnerOutput(stderr, formatLoggedValues(loggedValues));
};

console.log = writeStdout;
console.info = writeStdout;
console.debug = writeStdout;
console.warn = writeStderr;
console.error = writeStderr;

const runScript = async ({ runID, code }: CodeRunRequest, prepareCode: (code: string) => string) => {
  stdout = '';
  stderr = '';
  postMessage({ kind: 'started' });
  try {
    const block = new Function(`return ${wrapJavaScriptSample(prepareCode(code))};`);
    await block();
    postMessage({ kind: 'printed', runID, stdout, stderr });
  } catch (error) {
    postMessage({ kind: 'raised', runID, stdout, stderr, errorLine: readThrownLine(error) });
  }
};

export const listenForScriptRuns = (prepareCode: (code: string) => string) => {
  addEventListener('message', (event: MessageEvent<CodeRunRequest>) => {
    void runScript(event.data, prepareCode);
  });
};
