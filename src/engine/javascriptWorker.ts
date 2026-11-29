import { appendRunnerOutput } from './runnerOutput';

import type { CodeRunEvent, CodeRunRequest } from '../types';

declare function postMessage(event: CodeRunEvent): void;

let stdout = '';
let stderr = '';

const formatValue = (logged: unknown): string => {
  if (typeof logged === 'string') return logged;
  if (typeof logged === 'bigint') return `${logged}n`;
  if (logged instanceof Error) return `${logged.name}: ${logged.message}`;
  try {
    return JSON.stringify(logged) ?? String(logged);
  } catch {
    return String(logged);
  }
};

const formatValues = (loggedValues: unknown[]): string => `${loggedValues.map(formatValue).join(' ')}\n`;

const readThrownLine = (error: unknown): string =>
  error instanceof Error ? `${error.name}: ${error.message}` : `Uncaught ${formatValue(error)}`;

const writeStdout = (...loggedValues: unknown[]) => {
  stdout = appendRunnerOutput(stdout, formatValues(loggedValues));
};

const writeStderr = (...loggedValues: unknown[]) => {
  stderr = appendRunnerOutput(stderr, formatValues(loggedValues));
};

console.log = writeStdout;
console.info = writeStdout;
console.debug = writeStdout;
console.warn = writeStderr;
console.error = writeStderr;

const runJavaScript = async ({ runID, code }: CodeRunRequest) => {
  stdout = '';
  stderr = '';
  postMessage({ kind: 'started' });
  try {
    const block = new Function(`return (async () => {\n${code}\n})();`);
    await block();
    postMessage({ kind: 'printed', runID, stdout, stderr });
  } catch (error) {
    postMessage({ kind: 'raised', runID, stdout, stderr, errorLine: readThrownLine(error) });
  }
};

addEventListener('message', (event: MessageEvent<CodeRunRequest>) => {
  void runJavaScript(event.data);
});
