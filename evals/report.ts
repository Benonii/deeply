import type { CaseResult, EvalReport } from './types';

const REPLY_CHARS_SHOWN = 300;

const COUNT_WIDTH = 8;

const formatRatio = (ratio: number | null) => (ratio === null ? 'n/a' : `${(ratio * 100).toFixed(1)}%`);

const formatCounts = (counts: number[]) => counts.map((count) => String(count).padStart(COUNT_WIDTH)).join('  ');

function describeDisagreement(caseResult: CaseResult): string[] {
  const found = caseResult.problems.length > 0 ? caseResult.problems.join(' | ') : 'no problems found';
  return [
    `- ${caseResult.id} (${caseResult.kind}): expected ${caseResult.expected}, got ${caseResult.got}`,
    `    label: ${caseResult.reason}`,
    `    check: ${caseResult.error ?? found}`,
    ...(caseResult.error === undefined ? [] : [`    reply: ${caseResult.reply.slice(0, REPLY_CHARS_SHOWN)}`])
  ];
}

function describeTokens({ tokens, score }: EvalReport): string {
  const perCase = (count: number) => Math.round(count / Math.max(1, score.total));
  return `tokens          ${tokens.inputTokens} in, ${tokens.outputTokens} out (${perCase(tokens.inputTokens)} in, ${perCase(tokens.outputTokens)} out per case)`;
}

export function formatReport(report: EvalReport): string {
  const { score } = report;
  const { confusion } = score;
  return [
    `${report.checkId} ${report.checkVersion}, judge ${report.judge}, ${score.total} cases`,
    '',
    `accuracy        ${formatRatio(score.accuracy)} (${score.correct} of ${score.total})`,
    `fail precision  ${formatRatio(score.failPrecision)}`,
    `fail recall     ${formatRatio(score.failRecall)}`,
    `clear cases     ${score.accuracyByKind.clear.correct} of ${score.accuracyByKind.clear.total} agree`,
    `borderline      ${score.accuracyByKind.borderline.correct} of ${score.accuracyByKind.borderline.total} agree`,
    `errors          ${score.errors}`,
    `cost            $${report.costUSD.toFixed(4)}`,
    ...(report.tokens.inputTokens + report.tokens.outputTokens === 0 ? [] : [describeTokens(report)]),
    ...(report.knownLimit === undefined ? [] : [`known limit     ${report.knownLimit}`]),
    '',
    '              got fail  got pass     error',
    `label fail  ${formatCounts([confusion.failCaught, confusion.failMissed, confusion.failErrored])}`,
    `label pass  ${formatCounts([confusion.passFlagged, confusion.passKept, confusion.passErrored])}`,
    '',
    report.disagreements.length === 0 ? 'No disagreements.' : 'Disagreements:',
    ...report.disagreements.flatMap(describeDisagreement)
  ].join('\n');
}
