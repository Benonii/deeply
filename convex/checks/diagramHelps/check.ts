import { DIAGRAM_CRITERIA } from './criteria';
import { gradeAnswers, isGradePassing } from './grade';
import { listJudgedDiagrams } from './render';
import { diagramHelpsThresholds } from './thresholds';

import type { CheckInput, CheckModule, CheckOutcome, CheckProblem } from '../types';
import type { DiagramJudgment, JudgedDiagram } from '../types';

const { flagBelow, topScore } = diagramHelpsThresholds;

function describeMissedAnswers(diagram: JudgedDiagram, judgment: DiagramJudgment): string[] {
  if (diagram.readerQuestions.length === 0)
    return diagram.kind === 'code' ? ['the code diagram has no reader questions'] : [];
  const grade = gradeAnswers(diagram.readerQuestions, judgment.answers);
  if (isGradePassing(grade)) return [];
  const misses = grade.missed.map((miss) => `"${miss.question}" expected "${miss.expected}", got "${miss.answered}"`);
  return [`a reader who sees only the diagram answered ${grade.correct} of ${grade.total}: ${misses.join('; ')}`];
}

function describeLowScores(judgment: DiagramJudgment): string[] {
  const scores = judgment.scores;
  if (scores === undefined) return [];
  return DIAGRAM_CRITERIA.filter((criterion) => scores[criterion.key] < flagBelow).map(
    (criterion) => `${criterion.label} scores ${scores[criterion.key]} of ${topScore}: ${criterion.fix}`
  );
}

function listDiagramProblems(diagram: JudgedDiagram, judgment: DiagramJudgment | undefined): string[] {
  if (judgment === undefined) return ['the diagram was not judged'];
  if (judgment.error !== undefined) return [`the judge did not answer: ${judgment.error}`];
  const messages = [...describeMissedAnswers(diagram, judgment), ...describeLowScores(judgment)];
  const hasNote = judgment.note !== undefined && judgment.note.length > 0;
  return messages.length > 0 && hasNote ? [...messages, `judge's note: ${judgment.note}`] : messages;
}

export function checkDiagramHelps({ pack, diagramJudgments }: CheckInput): CheckOutcome {
  const diagrams = listJudgedDiagrams(pack);
  if (diagrams.length > 0 && diagramJudgments === undefined)
    return { pass: true, problems: [{ where: pack.id, message: 'the diagrams were not judged' }], fixNote: '' };
  const judgments = new Map((diagramJudgments ?? []).map((judgment) => [judgment.where, judgment]));
  const problems: CheckProblem[] = diagrams.flatMap((diagram) =>
    listDiagramProblems(diagram, judgments.get(diagram.where)).map((message) => ({ where: diagram.where, message }))
  );
  return {
    pass: problems.length === 0,
    problems,
    fixNote: problems.map((problem) => `${problem.where}: ${problem.message}`).join('; ')
  };
}

export const diagramHelpsCheck: CheckModule = {
  checkId: 'diagram-helps',
  version: '1.0.0',
  stage: 'network',
  run: checkDiagramHelps
};
