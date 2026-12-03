'use node';

import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import 'pyodide';

import { OPENSSL_KEY_DERIVATION_SOURCE, SCRYPT_MENTION } from './pythonRuntime';
import { PYTHON_LOCKDOWN_SOURCE, PYTHON_SANDBOX_WORKER_SOURCE } from './pythonSandboxWorker';
import { PYTHON_LOAD_FAILED_LINE, RUN_TIMEOUT_LINE, RUN_TIMEOUT_MILLISECONDS } from './runnerOutput';
import { appendRunnerOutput, readPythonFailure } from './runnerOutput';

import type { CodeSampleRun, PythonSession, PythonWorkerMessage } from './types';

const LOAD_TIMEOUT_MILLISECONDS = 120000;
const INTERRUPT_GRACE_MILLISECONDS = 2000;
const ALARM_SIGNAL = 14;
const WORKER_LOST_LINE = 'The Python runner stopped unexpectedly.';

const STOP_ON_ALARM_SOURCE = `
import signal
def stop_on_alarm(signal_number, frame):
    raise TimeoutError(${JSON.stringify(RUN_TIMEOUT_LINE)})
signal.signal(signal.SIGALRM, stop_on_alarm)
`;

const startWorker = (interrupt: Uint8Array, pyodideURL = import.meta.resolve('pyodide')): Worker =>
  new Worker(PYTHON_SANDBOX_WORKER_SOURCE, {
    eval: true,
    env: {},
    stdout: true,
    stderr: true,
    workerData: {
      pyodideURL,
      indexURL: `${dirname(fileURLToPath(pyodideURL))}/`,
      packageCacheDirectory: join(tmpdir(), 'deeply-pyodide-packages'),
      lockdownSource: `${PYTHON_LOCKDOWN_SOURCE}\n${STOP_ON_ALARM_SOURCE}`,
      preparationSource: OPENSSL_KEY_DERIVATION_SOURCE,
      scryptPattern: SCRYPT_MENTION.source,
      interruptBuffer: interrupt.buffer
    }
  });

export function openPythonSession(): PythonSession {
  let worker: Worker | null = null;
  const interrupt = new Uint8Array(new SharedArrayBuffer(1));
  const run = (code: string): Promise<CodeSampleRun> =>
    new Promise((resolve) => {
      worker ??= startWorker(interrupt);
      const active = worker;
      const printed = { stdout: '', stderr: '' };
      interrupt[0] = 0;
      const finish = (outcome: CodeSampleRun) => {
        clearTimeout(timer);
        active.off('message', readMessage);
        active.off('error', loseWorker);
        active.off('exit', loseWorker);
        active.unref();
        resolve(outcome);
      };
      const discard = (outcome: CodeSampleRun) => {
        worker = null;
        void active.terminate();
        finish(outcome);
      };
      const loseWorker = () => discard({ ...printed, errorLine: WORKER_LOST_LINE });
      const readMessage = (message: PythonWorkerMessage) => {
        if (message.kind === 'output') {
          printed[message.stream] = appendRunnerOutput(printed[message.stream], message.text);
          return;
        }
        if (message.kind === 'started') {
          clearTimeout(timer);
          timer = setTimeout(() => {
            interrupt[0] = ALARM_SIGNAL;
            timer = setTimeout(
              () => discard({ ...printed, errorLine: RUN_TIMEOUT_LINE }),
              INTERRUPT_GRACE_MILLISECONDS
            );
          }, RUN_TIMEOUT_MILLISECONDS);
          return;
        }
        if (message.kind === 'loadFailed')
          return discard({ stdout: '', stderr: message.message, errorLine: PYTHON_LOAD_FAILED_LINE });
        if (message.kind === 'finished') return finish({ ...printed });
        const { traceback, errorLine } = readPythonFailure(message.message);
        finish({
          stdout: printed.stdout,
          stderr: appendRunnerOutput(printed.stderr, traceback),
          errorLine
        });
      };
      let timer = setTimeout(
        () => discard({ ...printed, errorLine: PYTHON_LOAD_FAILED_LINE }),
        LOAD_TIMEOUT_MILLISECONDS
      );
      active.ref();
      active.on('message', readMessage);
      active.on('error', loseWorker);
      active.on('exit', loseWorker);
      active.postMessage(code);
    });
  return { run };
}
