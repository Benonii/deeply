import { internal } from '../_generated/api';
import { listTopicWords } from '../courseSearch/topicWords';
import { proposeSubCourse } from './subCourseProposal';

import type { ProposeSubCourseOutcome } from '../lib/types';
import type { SubCourseOfferSource, SubCourseRequest } from './types';

export async function offerSubCourse(
  source: SubCourseOfferSource,
  request: SubCourseRequest
): Promise<ProposeSubCourseOutcome> {
  const proposal = proposeSubCourse(source, request);
  if (proposal.kind !== 'proposed' || request.isWantedAnyway) return proposal;
  const topicWords = listTopicWords(proposal.topic);
  if (topicWords.length === 0) return proposal;
  const section = await source.actionContext.runQuery(internal.courseSearch.search.findOtherCourseSection, {
    ownerId: source.userId,
    topicWords,
    openCourseId: source.learnerCourseId
  });
  return section ? { kind: 'covered', section } : { ...proposal, otherCourses: 'noMatch' };
}
