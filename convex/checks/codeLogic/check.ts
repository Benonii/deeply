import { listCodeLogicVersions, listCodeVersions } from '../../lib/codeVersions';
import { listPlacedBlocks } from '../moduleText';
import { checkBoundaries, checkStepLines, checkStepOrder } from './lines';
import { checkDiagram, checkLanguageEntries, checkMessageLines } from './names';
import { checkNames, checkPartyCode } from './names';
import { checkArrows, checkHolds, checkPrints, compareStories } from './story';
import { codeLogicThresholds } from './thresholds';

import type { Block, CodeBlock, ModulePack } from '../../lib/courseSchema';
import type { CodeLogicTrace, CodeLogicVersion } from '../../lib/types';
import type { CheckInput, CheckModule, CheckOutcome, CheckProblem, CodeLogicSubject } from '../types';

const countLines = (code: string) => code.replace(/\n+$/, '').split('\n').length;

export function countLongestVersionLines(block: CodeBlock): number {
  return Math.max(...listCodeVersions(block).map((version) => countLines(version.code)));
}

export function isMissingLogic(block: Block): block is CodeBlock {
  if (block.type !== 'code' || block.logic !== undefined) return false;
  return countLongestVersionLines(block) >= codeLogicThresholds.minimumLinesForLogic;
}

export function listCodeLogicFixNotes(outcome: CheckOutcome): string[] {
  return outcome.problems.map((problem) => `${codeLogicCheck.checkId}: ${problem.where}: ${problem.message}`);
}

const listMissingLogic = (pack: ModulePack): CheckProblem[] =>
  listPlacedBlocks(pack).flatMap(({ block, where }) => {
    if (!isMissingLogic(block)) return [];
    const lineCount = countLongestVersionLines(block);
    return [{ where, message: `a ${lineCount}-line code sample needs logic: its steps, names and diagram` }];
  });

const findTrace = (traces: CodeLogicTrace[], version: CodeLogicVersion) =>
  traces.find((trace) => trace.block === version.block && trace.language === version.language);

const checkRun = (subject: CodeLogicSubject, trace: CodeLogicTrace): string[] => {
  const structure = [
    ...checkBoundaries(subject, trace.statements),
    ...checkStepOrder(subject, trace.statements),
    ...checkPartyCode(subject, trace.definitions)
  ];
  if (structure.length > 0) return structure;
  if (trace.error !== undefined) return [`raises ${trace.error} while the steps run`];
  return [...checkPrints(subject, trace), ...checkHolds(subject, trace), ...checkArrows(subject, trace)];
};

const checkVersion = (version: CodeLogicVersion, traces: CodeLogicTrace[] | undefined): string[] => {
  const subject = { version, lines: version.code.split('\n') };
  const written = [
    ...checkLanguageEntries(subject),
    ...checkStepLines(subject),
    ...checkNames(subject),
    ...checkMessageLines(subject)
  ];
  if (version.runnable === undefined || written.length > 0) return written;
  const trace = findTrace(traces ?? [], version);
  if (trace === undefined) return ['was not run, so its steps are unproven'];
  return checkRun(subject, trace);
};

const listBlockProblems = (versions: CodeLogicVersion[], traces: CodeLogicTrace[] | undefined): CheckProblem[] => {
  const [{ where, block, logic }] = versions;
  const blockTraces = versions.flatMap((version) => findTrace(traces ?? [], version) ?? []);
  return [
    ...checkDiagram(logic).map((message) => ({ where, message: `code block ${block}: ${message}` })),
    ...versions.flatMap((version) =>
      checkVersion(version, traces).map((message) => ({
        where,
        message: `code block ${version.block} ${version.language}: ${message}`
      }))
    ),
    ...compareStories(blockTraces.filter((trace) => trace.error === undefined)).map((message) => ({
      where,
      message: `code block ${block}: ${message}`
    }))
  ];
};

export function checkCodeLogic(pack: ModulePack, traces?: CodeLogicTrace[]): CheckOutcome {
  const versionsByBlock = new Map<number, CodeLogicVersion[]>();
  for (const version of listCodeLogicVersions(pack))
    versionsByBlock.set(version.block, [...(versionsByBlock.get(version.block) ?? []), version]);
  const problems = [
    ...listMissingLogic(pack),
    ...[...versionsByBlock.values()].flatMap((versions) => listBlockProblems(versions, traces))
  ];
  return { pass: problems.length === 0, problems, fixNote: problems.map((problem) => problem.message).join('; ') };
}

export const codeLogicCheck: CheckModule = {
  checkId: 'code-logic',
  version: '1.0.0',
  stage: 'code',
  run: ({ pack, codeLogicTraces }: CheckInput) => checkCodeLogic(pack, codeLogicTraces)
};
