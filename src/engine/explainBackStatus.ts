import type { ConceptActivityRow } from '../../convex/lib/types';
import type { ExplainBackGrade, ExplainBackStatus } from '../types';

export function readSavedExplainBack(activity: ConceptActivityRow | undefined) {
  const savedAnswer = activity?.detail.kind === 'explainBack' ? activity.detail : null;
  const grade: ExplainBackGrade | null = savedAnswer?.status === 'graded' ? savedAnswer : null;
  const metCount = grade ? grade.points.filter((point) => point.isMet).length : 0;
  return { savedAnswer, grade, metCount };
}

export function readStatusLabel({ isMarking, isSaved, grade, metCount }: ExplainBackStatus): string {
  if (isMarking) return 'Marking…';
  if (!grade) return isSaved ? 'Saved · not marked' : '';
  const score = `${metCount} of ${grade.points.length} points`;
  return grade.isPass ? `Marked · ${score}` : `Marked · ${score}, not yet`;
}
