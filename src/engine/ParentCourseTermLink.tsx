import { Link } from '@farm.js/core/client';

import type { ParentTermLink } from '../types';

interface ParentCourseTermLinkProps {
  link: ParentTermLink;
}

export const ParentCourseTermLink = ({ link }: ParentCourseTermLinkProps) => {
  if (!link.href || link.moduleNumber === null)
    return <span className="term-ref-back">Taught in the parent course</span>;
  return (
    <Link className="term-ref-back" href={link.href}>
      Taught in the parent course, module {link.moduleNumber}: {link.moduleTitle} →
    </Link>
  );
};
