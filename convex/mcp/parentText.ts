import { describeAnchorPlace } from '../lib/subCourseParents';

import type { ParentCourseView } from '../lib/types';

export const PARENT_TERMS_RULE =
  'These terms count as known. Mark one where it appears, with a glossary entry that copies its term and definition and sets taughtInParent to the parent module id named here, so the reader gets a link back to the parent. Never set taughtIn on it, and never give it a new definition.';

export const PARENT_CONCEPTS_RULE =
  'The learner already knows what the parent taught. When a concept here needs one of these, add it to the concept map with role "assumed" instead of teaching it again.';

export function listParentTermLines(parent: ParentCourseView): string[] {
  return parent.knownTerms.map(
    (term) =>
      `- [[${term.id}]] ${term.term}: ${term.definition} (taughtInParent: ${term.moduleId}, parent module ${term.moduleNumber})`
  );
}

function listParentConceptLines(parent: ParentCourseView): string[] {
  if (parent.taughtConcepts.length === 0) return ['Concepts the parent already taught: none recorded.'];
  const names = parent.taughtConcepts.map((concept) => `${concept.name} (module ${concept.moduleNumber})`);
  return [`Concepts the parent already taught: ${names.join(', ')}.`, PARENT_CONCEPTS_RULE];
}

export function listParentLines(parent: ParentCourseView | null): string[] {
  if (!parent) return [];
  const terms = listParentTermLines(parent);
  return [
    `Sub-course of: ${parent.title} (parent course ${parent.courseId})`,
    `Started from: ${describeAnchorPlace(parent.anchor)} of the parent course`,
    ...(parent.anchor.quote ? [`Quote it started from: "${parent.anchor.quote}"`] : []),
    ...listParentConceptLines(parent),
    ...(terms.length > 0
      ? [`Terms the parent already taught (${terms.length}):`, ...terms, PARENT_TERMS_RULE]
      : ['Terms the parent already taught: none recorded.'])
  ];
}
