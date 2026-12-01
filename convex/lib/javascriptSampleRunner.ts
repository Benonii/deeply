'use node';

import { webcrypto } from 'node:crypto';
import { createContext, runInContext } from 'node:vm';

import { formatLoggedValues, readThrownLine, wrapJavaScriptSample } from './javascriptRuntime';
import { RUN_TIMEOUT_LINE, RUN_TIMEOUT_MILLISECONDS, appendRunnerOutput } from './runnerOutput';

import type { CodeSampleRun } from './types';

const WORKER_GLOBALS = {
  crypto: webcrypto,
  TextEncoder,
  TextDecoder,
  URL,
  URLSearchParams,
  atob,
  btoa,
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  queueMicrotask,
  structuredClone,
  performance,
  fetch,
  Headers,
  Request,
  Response,
  AbortController,
  Blob
};

const waitForTimeout = (): Promise<'timed out'> =>
  new Promise((resolve) => setTimeout(() => resolve('timed out'), RUN_TIMEOUT_MILLISECONDS).unref());

const isScriptTimeout = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT';

export async function runJavaScriptSample(code: string): Promise<CodeSampleRun> {
  const printed = { stdout: '', stderr: '' };
  const writeStdout = (...loggedValues: unknown[]) => {
    printed.stdout = appendRunnerOutput(printed.stdout, formatLoggedValues(loggedValues));
  };
  const writeStderr = (...loggedValues: unknown[]) => {
    printed.stderr = appendRunnerOutput(printed.stderr, formatLoggedValues(loggedValues));
  };
  const capturedConsole = {
    log: writeStdout,
    info: writeStdout,
    debug: writeStdout,
    warn: writeStderr,
    error: writeStderr
  };
  const context = createContext({ ...WORKER_GLOBALS, console: capturedConsole });
  runInContext('globalThis.self = globalThis;', context);
  try {
    const running: Promise<unknown> = runInContext(wrapJavaScriptSample(code), context, {
      timeout: RUN_TIMEOUT_MILLISECONDS
    });
    const outcome = await Promise.race([running.then(() => 'finished' as const), waitForTimeout()]);
    if (outcome === 'timed out') return { ...printed, errorLine: RUN_TIMEOUT_LINE };
    return printed;
  } catch (error) {
    if (isScriptTimeout(error)) return { ...printed, errorLine: RUN_TIMEOUT_LINE };
    return { ...printed, errorLine: readThrownLine(error) };
  }
}
