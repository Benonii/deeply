'use node';

import { buildJavaScriptTracer } from './codeLogicJavaScript';
import { buildPythonTracer } from './codeLogicPython';
import { buildCodeLogicPlan, readTracedOutput } from './codeLogicRun';
import { listCodeLogicVersions } from './codeVersions';
import { runJavaScriptSample } from './javascriptSampleRunner';
import { openPythonSession } from './pythonSampleRunner';
import { readErrorMessage } from './runnerOutput';
import { stripTypeScript } from './typescriptRuntime';
import { parseTypeScript } from './typescriptSyntax';

import type { ModulePack } from './courseSchema';
import type { CodeLogicTrace, CodeLogicVersion, CodeSampleRun, PythonSession } from './types';
import type { TypeScriptSyntax } from './types';

const EMPTY_SYNTAX: TypeScriptSyntax = { statements: [], declarations: [] };

const readTrace = (version: CodeLogicVersion, run: CodeSampleRun, syntax: TypeScriptSyntax): CodeLogicTrace => {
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

const traceJavaScript = async (version: CodeLogicVersion, language: 'javascript' | 'typescript') => {
  let syntax: TypeScriptSyntax;
  try {
    syntax = parseTypeScript(version.code, language);
  } catch (error) {
    return readTrace(version, { stdout: '', stderr: '', errorLine: readErrorMessage(error) }, EMPTY_SYNTAX);
  }
  const instrumented = buildJavaScriptTracer(buildCodeLogicPlan(version), syntax);
  const javascript = language === 'typescript' ? stripTypeScript(instrumented) : instrumented;
  return readTrace(version, await runJavaScriptSample(javascript), syntax);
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
