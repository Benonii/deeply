import { shorten } from '../checks/moduleText';
import { describeAnchorPlace } from '../lib/subCourseParents';
import { fitText, wrapInTag } from '../lib/textBudget';

import type { FittedText, ParentCourseView } from '../lib/types';
import type { SubCourseParentContext } from './types';

const PARENT_BRIEF_TAG = 'parent-course';

const ANCHOR_TAG = 'sub-course-anchor';

const SUB_COURSE_LINE_LEAD = 'Sub-course started:';

const PARENT_LEAD =
  'This chat is a sub-course: it goes deeper on one topic from the parent course below, which the person studied first. The parent course is read only. Use it to know what they already learned and to connect back to it. Mark a parent term as [[term-id]] only when this course glossary lists its id.';

const GLOSSARY_DEFINITION_LENGTH = 140;

function describeTaughtRange(parent: ParentCourseView): string {
  return parent.taughtUntilModule === null ? '' : ` (modules 1 to ${parent.taughtUntilModule})`;
}

function listParentSegments(parent: ParentCourseView): string[] {
  const concepts = parent.taughtConcepts.map((concept) => `- ${concept.name} (module ${concept.moduleNumber})`);
  const terms = parent.knownTerms.map(
    (term) => `- ${term.term} (module ${term.moduleNumber}): ${shorten(term.definition, GLOSSARY_DEFINITION_LENGTH)}`
  );
  const isTextMissing = concepts.length === 0 && terms.length === 0;
  return [
    `Parent course: ${parent.title}`,
    isTextMissing ? "The parent course's text is not available here, so lean on the anchor below." : '',
    concepts.length > 0
      ? `Concepts the parent has taught so far${describeTaughtRange(parent)}:\n${concepts.join('\n')}`
      : '',
    terms.length > 0 ? `Parent glossary, terms the person already met:\n${terms.join('\n')}` : ''
  ].filter((segment) => segment.length > 0);
}

export function renderParentBrief(parent: ParentCourseView, budget: number): FittedText {
  const fitted = fitText([PARENT_LEAD, ...listParentSegments(parent)].join('\n\n'), budget);
  return { text: wrapInTag(PARENT_BRIEF_TAG, fitted.text), isTrimmed: fitted.isTrimmed };
}

export function renderAnchor({ course, goal }: SubCourseParentContext): string {
  const { anchor } = course;
  const lines = [
    `The person started this sub-course from ${describeAnchorPlace(anchor)} of the parent course.`,
    anchor.quote ? `They selected: "${anchor.quote}"` : '',
    goal ? `Why they went deeper: ${goal}` : ''
  ];
  return wrapInTag(ANCHOR_TAG, lines.filter((line) => line.length > 0).join('\n'));
}

export function listSubCourseLines(topics: string[] | undefined): string[] {
  return (topics ?? []).map((topic) => `${SUB_COURSE_LINE_LEAD} ${topic}`);
}
