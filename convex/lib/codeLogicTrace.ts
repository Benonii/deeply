'use node';

import { buildJavaScriptTracer } from './codeLogicJavaScript';
import { buildPythonTracer } from './codeLogicPython';
import { buildCodeLogicPlan, readTracedOutput } from './codeLogicRun';
import { listCodeLogicVersions } from './codeVersions';
import { runJavaScriptSample } from './javascriptSampleRunner';
import { readJavaScriptSyntax } from './javascriptSyntax';
import { openPythonSession } from './pythonSampleRunner';
import { readErrorMessage } from './runnerOutput';
import { stripTypeScript } from './typescriptRuntime';

import type { ModulePack } from './courseSchema';
import type { CodeLogicTrace, CodeLogicVersion, CodeSampleRun, PythonSession } from './types';
import type { JavaScriptSyntax } from './types';

const EMPTY_SYNTAX: JavaScriptSyntax = { statements: [], declarations: [] };

const readTrace = (version: CodeLogicVersion, run: CodeSampleRun, syntax: JavaScriptSyntax): CodeLogicTrace => {
  const { stepPrints, report } = readTracedOutput(run.stdout, version.logic.steps.length);
  const error = report?.error ?? run.errorLine ?? (report === undefined ? 'the tracer printed no report' : undefined);
  return {
    block: version.block,
    language: version.language,
    stepPrints,
    events: report?.events ?? [],
    holds: report?.holds ?? [],
    dataParties: report?.dataParties ?? [],
    statements:
      report?.statements ?? syntax.statements.map(({ start, end, isDefinition }) => ({ start, end, isDefinition })),
    definitions:
      report?.definitions ??
      syntax.declarations.map(({ name, qualifiedName, start, end }) => ({ name, qualifiedName, start, end })),
    ...(error === undefined ? {} : { error })
  };
};

const buildJavaScriptPlan = (version: CodeLogicVersion, javascript: string, language: 'javascript' | 'typescript') => {
  const plan = buildCodeLogicPlan(version);
  const readCheck = (check: string) => (language === 'typescript' ? stripTypeScript(check) : check);
  return {
    ...plan,
    code: javascript,
    steps: plan.steps.map((step) => ({
      ...step,
      holds: step.holds.map((hold) => ({ ...hold, check: readCheck(hold.check) }))
    }))
  };
};

const traceJavaScript = async (version: CodeLogicVersion, language: 'javascript' | 'typescript') => {
  let instrumented: string;
  let syntax: JavaScriptSyntax;
  try {
    const parsed = readJavaScriptSyntax(version.code, language);
    syntax = parsed.syntax;
    instrumented = buildJavaScriptTracer(buildJavaScriptPlan(version, parsed.javascript, language), syntax);
  } catch (error) {
    return readTrace(version, { stdout: '', stderr: '', errorLine: readErrorMessage(error) }, EMPTY_SYNTAX);
  }
  return readTrace(version, await runJavaScriptSample(instrumented), syntax);
};

const traceVersion = async (version: CodeLogicVersion, pythonSession: PythonSession) => {
  if (version.runnable === 'python') {
    const run = await pythonSession.run(buildPythonTracer(buildCodeLogicPlan(version)));
    return readTrace(version, run, EMPTY_SYNTAX);
  }
  if (version.runnable === undefined) return undefined;
  return traceJavaScript(version, version.runnable);
};

export async function traceCodeLogic(pack: ModulePack): Promise<CodeLogicTrace[]> {
  const pythonSession = openPythonSession();
  const traces: CodeLogicTrace[] = [];
  for (const version of listCodeLogicVersions(pack)) {
    const trace = await traceVersion(version, pythonSession);
    if (trace !== undefined) traces.push(trace);
  }
  return traces;
}
