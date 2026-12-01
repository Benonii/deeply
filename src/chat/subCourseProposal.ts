import { formatWait } from '../../convex/lib/chat';
import { QUOTE_MAX_LENGTH } from '../../convex/lib/chatParts';

import type { StartSubCourseOutcome, SubCourseProposal } from '../../convex/lib/types';
import type { ShellCourse } from '../platform/model';
import type { SubCourseAnchorPosition } from '../types';

const SUGGESTED_TOPIC_LENGTH = 80;

const TRAILING_PUNCTUATION = /[\s.,;:!?…"“”'‘’-]+$/u;

const SENTENCE_END = /(?<=[.!?])\s/;

export const START_FAILED_MESSAGE = "Couldn't start the sub-course. Try again.";

export function readSuggestedTopic(text: string): string {
  const firstSentence = text.replace(/\s+/g, ' ').trim().split(SENTENCE_END)[0] ?? '';
  if (firstSentence.length <= SUGGESTED_TOPIC_LENGTH) return firstSentence.replace(TRAILING_PUNCTUATION, '');
  const cut = firstSentence.slice(0, SUGGESTED_TOPIC_LENGTH);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(TRAILING_PUNCTUATION, '');
}

export function buildSelectionProposal(
  course: ShellCourse,
  position: SubCourseAnchorPosition | null,
  quote: string
): SubCourseProposal | null {
  const opened = course.modules.find((courseModule) => courseModule.id === position?.moduleId);
  const anchorModule = opened ?? course.modules[0];
  if (!anchorModule) return null;
  const sectionId = opened && position?.sectionId ? position.sectionId : '';
  const section = anchorModule.pack?.sections.find((candidate) => candidate.id === sectionId);
  return {
    topic: readSuggestedTopic(quote),
    parentCourseTitle: course.title,
    anchor: { moduleId: anchorModule.id, ...(sectionId ? { sectionId } : {}), quote: quote.slice(0, QUOTE_MAX_LENGTH) },
    moduleNumber: anchorModule.n,
    moduleTitle: anchorModule.title,
    ...(section ? { sectionTitle: section.title } : {})
  };
}

export function readAnchorLabel(proposal: SubCourseProposal): string {
  const place = `module ${proposal.moduleNumber}, “${proposal.moduleTitle}”`;
  return proposal.sectionTitle ? `${place} (${proposal.sectionTitle})` : place;
}

export function readStartProblem(outcome: Exclude<StartSubCourseOutcome, { kind: 'started' }>): string {
  if (outcome.kind === 'rejected') return outcome.problem;
  return `You have started as many courses as allowed for now. Try again in ${formatWait(outcome.retryAfterMs)}.`;
}
