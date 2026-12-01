import { Link } from '@farm.js/core/client';

import { useLesson } from './lesson';
import { ParentCourseTermLink } from './ParentCourseTermLink';
import { TermPopover } from './TermPopover';

interface TermMarkProps {
  termId: string;
  display: string;
}

export const TermMark = ({ termId, display }: TermMarkProps) => {
  const lesson = useLesson();
  const term = lesson.terms.get(termId);
  if (!term) return <>{display}</>;
  return (
    <TermPopover label={display === termId ? term.term : display} name={term.term} definition={term.definition}>
      {term.parentLink && <ParentCourseTermLink link={term.parentLink} />}
      {!term.parentLink && term.moduleId !== lesson.moduleId && (
        <Link className="term-ref-back" href={`${lesson.basePath}/m/${term.moduleId}`}>
          Taught in module {term.moduleNumber}: {term.moduleTitle} →
        </Link>
      )}
    </TermPopover>
  );
};
