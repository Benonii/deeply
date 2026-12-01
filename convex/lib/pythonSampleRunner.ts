'use node';

import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import { loadPyodide } from 'pyodide';

import { preparePythonRun } from './pythonRuntime';
import { PYTHON_LOAD_FAILED_LINE, RUN_TIMEOUT_LINE, RUN_TIMEOUT_MILLISECONDS } from './runnerOutput';
import { appendRunnerOutput, readErrorMessage, readPythonFailure } from './runnerOutput';

import type { PyodideAPI } from 'pyodide';
import type { CodeSampleRun, PythonSession } from './types';

const ALARM_SIGNAL = 14;
const PACKAGE_CACHE_DIRECTORY = join(tmpdir(), 'deeply-pyodide-packages');
const PYODIDE_DIRECTORY = `${dirname(fileURLToPath(import.meta.resolve('pyodide')))}/`;
const STOP_ON_ALARM_SOURCE = `
import signal
def stop_on_alarm(signal_number, frame):
    raise TimeoutError(${JSON.stringify(RUN_TIMEOUT_LINE)})
signal.signal(signal.SIGALRM, stop_on_alarm)
`;
const ALARM_WORKER_SOURCE = `
const { workerData } = require('node:worker_threads');
setTimeout(() => Atomics.store(new Uint8Array(workerData.buffer), 0, workerData.signal), workerData.milliseconds);
`;

interface LoadedPython {
  runtime: PyodideAPI;
  interrupt: Uint8Array;
  printed: { stdout: string; stderr: string };
}

const loadPython = async (): Promise<LoadedPython> => {
  const printed = { stdout: '', stderr: '' };
  const runtime = await loadPyodide({ indexURL: PYODIDE_DIRECTORY, packageCacheDir: PACKAGE_CACHE_DIRECTORY });
  const interrupt = new Uint8Array(new SharedArrayBuffer(1));
  runtime.setInterruptBuffer(interrupt);
  runtime.setStdin({ error: true });
  runtime.setStdout({ batched: (text) => (printed.stdout = appendRunnerOutput(printed.stdout, `${text}\n`)) });
  runtime.setStderr({ batched: (text) => (printed.stderr = appendRunnerOutput(printed.stderr, `${text}\n`)) });
  runtime.runPython(STOP_ON_ALARM_SOURCE, { globals: runtime.toPy({}) });
  return { runtime, interrupt, printed };
};

const startAlarm = (interrupt: Uint8Array): Worker => {
  interrupt[0] = 0;
  const workerData = { buffer: interrupt.buffer, signal: ALARM_SIGNAL, milliseconds: RUN_TIMEOUT_MILLISECONDS };
  return new Worker(ALARM_WORKER_SOURCE, { eval: true, workerData });
};

const waitForStuckRun = (): Promise<'stuck'> =>
  new Promise((resolve) => setTimeout(() => resolve('stuck'), RUN_TIMEOUT_MILLISECONDS + 1000).unref());

const describeRaise = (error: unknown, printed: LoadedPython['printed']): CodeSampleRun => {
  const { traceback, errorLine } = readPythonFailure(error);
  return { stdout: printed.stdout, stderr: appendRunnerOutput(printed.stderr, traceback), errorLine };
};

const runInPython = async (python: LoadedPython, code: string): Promise<CodeSampleRun | 'stuck'> => {
  const { runtime, interrupt, printed } = python;
  printed.stdout = '';
  printed.stderr = '';
  try {
    await preparePythonRun(runtime, code);
  } catch (error) {
    return describeRaise(error, printed);
  }
  const alarm = startAlarm(interrupt);
  try {
    const finished = runtime.runPythonAsync(code, { globals: runtime.toPy({}) }).then(() => 'finished' as const);
    const outcome = await Promise.race([finished, waitForStuckRun()]);
    if (outcome === 'stuck') return 'stuck';
    return { stdout: printed.stdout, stderr: printed.stderr };
  } catch (error) {
    return describeRaise(error, printed);
  } finally {
    await alarm.terminate();
    interrupt[0] = 0;
  }
};

export function openPythonSession(): PythonSession {
  let loading: Promise<LoadedPython> | null = null;
  const run = async (code: string): Promise<CodeSampleRun> => {
    loading ??= loadPython();
    let python: LoadedPython;
    try {
      python = await loading;
    } catch (error) {
      loading = null;
      return { stdout: '', stderr: readErrorMessage(error), errorLine: PYTHON_LOAD_FAILED_LINE };
    }
    const outcome = await runInPython(python, code);
    if (outcome !== 'stuck') return outcome;
    loading = null;
    return { stdout: python.printed.stdout, stderr: python.printed.stderr, errorLine: RUN_TIMEOUT_LINE };
  };
  return { run };
}
