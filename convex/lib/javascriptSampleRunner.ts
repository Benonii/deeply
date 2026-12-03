'use node';

import { getQuickJS } from 'quickjs-emscripten';

import { formatLoggedValue, wrapJavaScriptSample } from './javascriptRuntime';
import { installSandboxHost } from './javascriptSandboxHost';
import { JAVASCRIPT_SANDBOX_PRELUDE } from './javascriptSandboxPrelude';
import { RUN_TIMEOUT_LINE, RUN_TIMEOUT_MILLISECONDS, appendRunnerOutput } from './runnerOutput';

import type { QuickJSContext, QuickJSHandle, QuickJSRuntime } from 'quickjs-emscripten';
import type { CodeSampleRun } from './types';

const MEMORY_LIMIT_BYTES = 64 * 1024 * 1024;
const STACK_LIMIT_BYTES = 1024 * 1024;
const QUOTED_UNDEFINED_NAME = /^'([^']+)' is not defined$/;

const hasErrorShape = (dumped: unknown): dumped is { name: string; message: string } =>
  typeof dumped === 'object' &&
  dumped !== null &&
  'name' in dumped &&
  'message' in dumped &&
  typeof dumped.name === 'string' &&
  typeof dumped.message === 'string';

const describeSandboxError = (dumped: unknown, hasTimedOut: boolean): string => {
  if (hasTimedOut) return RUN_TIMEOUT_LINE;
  if (hasErrorShape(dumped))
    return `${dumped.name}: ${dumped.message.replace(QUOTED_UNDEFINED_NAME, '$1 is not defined')}`;
  return `Uncaught ${formatLoggedValue(dumped)}`;
};

const openRuntime = async (deadline: number): Promise<QuickJSRuntime> => {
  const runtime = (await getQuickJS()).newRuntime();
  runtime.setMemoryLimit(MEMORY_LIMIT_BYTES);
  runtime.setMaxStackSize(STACK_LIMIT_BYTES);
  runtime.setInterruptHandler(() => Date.now() > deadline);
  return runtime;
};

const runInSandbox = (runtime: QuickJSRuntime, context: QuickJSContext, code: string, deadline: number) => {
  const printed = { stdout: '', stderr: '' };
  const hostTimers = new Set<ReturnType<typeof setTimeout>>();
  let isOpen = true;
  let fireTimer: QuickJSHandle | undefined;
  let settle: (outcome: CodeSampleRun) => void = () => {};
  const finished = new Promise<CodeSampleRun>((resolve) => {
    settle = (outcome) => {
      isOpen = false;
      resolve(outcome);
    };
  });
  const raise = (errorHandle: QuickJSHandle) => {
    const dumped: unknown = context.dump(errorHandle);
    errorHandle.dispose();
    settle({ ...printed, errorLine: describeSandboxError(dumped, Date.now() > deadline) });
  };
  const runJobs = () => {
    const jobs = runtime.executePendingJobs();
    if (jobs.error) raise(jobs.error);
  };
  const fire = (timerID: number) => {
    const handle = fireTimer;
    if (!isOpen || handle === undefined) return;
    const called = context
      .newNumber(timerID)
      .consume((idHandle) => context.callFunction(handle, context.undefined, idHandle));
    if (called.error) return raise(called.error);
    called.value.dispose();
    runJobs();
  };
  installSandboxHost(context, {
    write: (stream, text) => {
      printed[stream] = appendRunnerOutput(printed[stream], text);
    },
    schedule: (timerID, delay) => {
      const hostTimer = setTimeout(() => {
        hostTimers.delete(hostTimer);
        fire(timerID);
      }, delay);
      hostTimers.add(hostTimer);
    }
  });
  fireTimer = context.unwrapResult(context.evalCode(JAVASCRIPT_SANDBOX_PRELUDE, 'prelude.js'));
  const evaluated = context.evalCode(wrapJavaScriptSample(code), 'sample.js');
  if (evaluated.error) raise(evaluated.error);
  else {
    void context.resolvePromise(evaluated.value).then((resolved) => {
      if (resolved.error) {
        if (isOpen) raise(resolved.error);
        else resolved.error.dispose();
        return;
      }
      resolved.value.dispose();
      settle({ ...printed });
    });
    evaluated.value.dispose();
    runJobs();
  }
  const stopAtDeadline = setTimeout(() => settle({ ...printed, errorLine: RUN_TIMEOUT_LINE }), deadline - Date.now());
  const release = () => {
    clearTimeout(stopAtDeadline);
    for (const hostTimer of hostTimers) clearTimeout(hostTimer);
    fireTimer?.dispose();
  };
  return { finished, release };
};

export async function runJavaScriptSample(code: string): Promise<CodeSampleRun> {
  const deadline = Date.now() + RUN_TIMEOUT_MILLISECONDS;
  const runtime = await openRuntime(deadline);
  const context = runtime.newContext();
  const { finished, release } = runInSandbox(runtime, context, code, deadline);
  try {
    return await finished;
  } finally {
    release();
    context.dispose();
    runtime.dispose();
  }
}
